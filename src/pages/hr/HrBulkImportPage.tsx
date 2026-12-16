import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  KeyRound,
  Mail,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/shared/Modal';
import { EmailPreviewModal } from '@/components/shared/EmailPreviewModal';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { resolveCourseConfig } from '@/data/mock/courseCatalog';
import { Candidate, CommunicationLog } from '@/types/portal';
import { parseExcelOrTextImport } from '@/utils/excelPasteParser';
import { buildGmailComposeUrl } from '@/utils/format';

const SAMPLE_EXCEL_TSV = `Full Name\tEmail\tPhone\tCollege\tCourse\tAcademic Year\tGraduation Year
Srinivas Kulkarni\tsrinivas.k@example.com\t+91 98490 55101\tCBIT Hyderabad\tFull Stack Web Development\t4th Year\t2027
Niharika Joshi\tniharika.j@example.com\t+91 98450 55102\tRVCE Bengaluru\tPython with Data Science\t3rd Year\t2028
Pranav Nair\tpranav.nair@example.com\t+91 94470 55103\tNIT Calicut\tHybrid Electric Vehicles\t4th Year\t2027
Deepika Verma\tdeepika.v@example.com\t+91 98200 55104\tCOEP Pune\tVLSI\t4th Year\t2027`;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const HrBulkImportPage: React.FC = () => {
  const {
    state,
    bulkImportStudentsAndSendRound1,
    bulkDispatchRound1Mails,
    deleteCandidate,
    bulkDeleteCandidates,
  } = usePortal();

  const [rawText, setRawText] = useState('');
  const [selectedCampaignId, setSelectedCampaignId] = useState(
    state.campaigns[0]?.id ?? 'cmp-01'
  );
  const [defaultCourse, setDefaultCourse] = useState(
    state.courses[0]?.name ?? 'Full Stack Web Development'
  );
  const [sendRound1Mail, setSendRound1Mail] = useState(true);

  const smtpAccounts = state.smtpAccounts ?? [];
  const savedSenders =
    smtpAccounts.length > 0
      ? smtpAccounts.map((a) => a.email)
      : state.settings.senderEmails && state.settings.senderEmails.length > 0
        ? state.settings.senderEmails
        : ['hr@korlance.in'];

  const [senderSelection, setSenderSelection] = useState(savedSenders[0]);
  const [customSenderEmail, setCustomSenderEmail] = useState('');
  const [customSenderPasskey, setCustomSenderPasskey] = useState('');

  // Quick single-student manual row adder
  const [quickName, setQuickName] = useState('');
  const [quickEmail, setQuickEmail] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickCollege, setQuickCollege] = useState('');

  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [courseOverrides, setCourseOverrides] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);
  const [sendingAll, setSendingAll] = useState(false);
  const [sendModes, setSendModes] = useState<Record<string, 'auto' | 'manual'>>({});
  const [selectedLogIds, setSelectedLogIds] = useState<string[]>([]);
  const [confirmBulkDeleteOpen, setConfirmBulkDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    logId: string;
    candidateId: string;
    name: string;
  } | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [blockedManualDrafts, setBlockedManualDrafts] = useState<
    Array<{ id: string; name: string; email: string; gmailUrl: string }>
  >([]);
  const [dispatchResult, setDispatchResult] = useState<{
    importedCount: number;
    skippedDuplicates: number;
    dispatchedCount?: number;
    draftCount?: number;
    createdLogs: CommunicationLog[];
    createdCandidates?: Candidate[];
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const existingEmails = useMemo(
    () => new Set(state.students.map((s) => s.email.toLowerCase().trim())),
    [state.students]
  );

  const parsedRows = useMemo(() => {
    const rows = parseExcelOrTextImport(rawText, defaultCourse, state.courses);
    return rows.map((row) => {
      const resolvedCourse = resolveCourseConfig(
        courseOverrides[row.rowKey] ?? row.courseOrDomain,
        state.courses
      ).name;
      const isExisting = row.valid && existingEmails.has(row.email.toLowerCase());
      return {
        ...row,
        courseOrDomain: resolvedCourse,
        isExisting,
      };
    });
  }, [courseOverrides, defaultCourse, existingEmails, rawText, state.courses]);

  const validRows = parsedRows.filter((r) => r.valid);

  const handleDownloadSampleCsv = () => {
    const csv = SAMPLE_EXCEL_TSV.replace(/\t/g, ',');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'korlance-student-excel-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddQuickStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickName.trim() || !EMAIL_REGEX.test(quickEmail.trim())) return;
    const row = `${quickName.trim()}\t${quickEmail.trim()}\t${quickPhone.trim() || 'Not provided'}\t${quickCollege.trim() || 'Direct Intake'}\t${defaultCourse}\t4th Year\t2027`;
    setRawText((prev) => (prev.trim() ? `${prev.trim()}\n${row}` : row));
    setQuickName('');
    setQuickEmail('');
    setQuickPhone('');
    setQuickCollege('');
    setDispatchResult(null);
  };

  const handleImportAndSend = async () => {
    if (validRows.length === 0 || importing) return;
    setImporting(true);
    setBlockedManualDrafts([]);
    try {
      const chosenSender =
        senderSelection === '__CUSTOM__' ? customSenderEmail.trim() : senderSelection;
      const resolvedSender = chosenSender || savedSenders[0];
      const hasAutoTransport = Boolean(
        customSenderPasskey.trim() ||
          smtpAccounts.some(
            (a) => a.email.toLowerCase() === resolvedSender.toLowerCase() && a.hasPasskey
          ) ||
          Boolean(state.settings.appsScriptWebhookUrl) ||
          Boolean(state.settings.hasResendKey)
      );

      const summary = await bulkImportStudentsAndSendRound1({
        campaignId: selectedCampaignId,
        sendRound1Mail,
        prepareOnly: sendRound1Mail,
        senderEmail: resolvedSender,
        senderPasskey:
          senderSelection === '__CUSTOM__' && customSenderPasskey.trim()
            ? customSenderPasskey.trim()
            : undefined,
        rows: validRows,
      });

      const initialModes: Record<string, 'auto' | 'manual'> = {};
      summary.createdLogs.forEach((l) => {
        initialModes[l.id] = hasAutoTransport ? 'auto' : 'manual';
      });
      setSendModes(initialModes);
      setSelectedLogIds([]);
      setDispatchResult(summary);
    } finally {
      setImporting(false);
    }
  };

  const handleSendAll = async () => {
    if (!dispatchResult || dispatchResult.createdLogs.length === 0 || sendingAll) return;

    const autoLogIds: string[] = [];
    const manualLogs: Array<{
      log: CommunicationLog;
      gmailUrl: string;
    }> = [];

    for (const dispatched of dispatchResult.createdLogs) {
      const log = state.communicationLogs.find((l) => l.id === dispatched.id) ?? dispatched;
      const mode = sendModes[log.id] ?? 'manual';
      if (mode === 'auto') {
        autoLogIds.push(log.id);
      } else {
        manualLogs.push({
          log,
          gmailUrl: buildGmailComposeUrl({
            to: log.recipientEmail,
            subject: log.subject,
            body: log.bodyPreview,
          }),
        });
      }
    }

    // Open browser Gmail compose drafts synchronously inside user gesture
    const blocked: Array<{ id: string; name: string; email: string; gmailUrl: string }> = [];
    manualLogs.forEach((item, idx) => {
      const win = window.open(item.gmailUrl, '_blank');
      if (win) {
        try {
          win.opener = null;
        } catch {
          // Cross-origin window opener isolation already active
        }
      } else if (idx > 0) {
        blocked.push({
          id: item.log.id,
          name: item.log.candidateName,
          email: item.log.recipientEmail,
          gmailUrl: item.gmailUrl,
        });
      }
    });
    setBlockedManualDrafts(blocked);

    const chosenSender =
      senderSelection === '__CUSTOM__' ? customSenderEmail.trim() : senderSelection;

    setSendingAll(true);
    try {
      const result = await bulkDispatchRound1Mails({
        autoLogIds,
        manualLogIds: manualLogs.map((m) => m.log.id),
        senderEmail: chosenSender || savedSenders[0],
        senderPasskey:
          senderSelection === '__CUSTOM__' && customSenderPasskey.trim()
            ? customSenderPasskey.trim()
            : undefined,
      });
      setDispatchResult((prev) =>
        prev
          ? {
              ...prev,
              dispatchedCount: (prev.dispatchedCount ?? 0) + result.sentCount,
              createdLogs: prev.createdLogs.map(
                (oldLog) =>
                  result.updatedLogs.find((u) => u.id === oldLog.id) ?? oldLog
              ),
            }
          : null
      );
    } finally {
      setSendingAll(false);
    }
  };

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Excel Paste & Direct Student Round 1 Invite Automation"
        subtitle="Paste rows from Excel/Google Sheets, type space-separated student lines in any column order, or add a single student below to immediately create Round 1 assessment links and send emails."
        breadcrumbs={[{ label: 'HR' }, { label: 'Excel Bulk Import' }]}
        actions={
          <>
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-3.5 py-2 text-xs font-bold text-[#17131f] hover:bg-[#f1edf7]"
            >
              <Download className="h-3.5 w-3.5" />
              Sample CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setRawText(SAMPLE_EXCEL_TSV);
                setDispatchResult(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#faf7ff] border border-[#c4b5fd] px-3.5 py-2 text-xs font-bold text-[#671eb8] hover:bg-[#f1edf7]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Paste Demo Excel Sheet
            </button>
          </>
        }
      />

      {/* Quick Single-Student Form */}
      <form
        onSubmit={handleAddQuickStudent}
        className="rounded-xl border border-[#eae6f0] bg-white p-4 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[#17131f] flex items-center gap-1.5">
            <UserPlus className="h-4 w-4 text-[#7c3aed]" />
            Quick Add Single Student (or paste lines directly in the box below)
          </span>
          <span className="text-[11px] text-[#6f6878]">
            Auto-appends row to your import list below
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            value={quickName}
            onChange={(e) => setQuickName(e.target.value)}
            placeholder="Student Full Name *"
            className="rounded-lg border border-[#ded5e9] bg-[#faf9fc] px-3 py-2"
          />
          <input
            type="email"
            value={quickEmail}
            onChange={(e) => setQuickEmail(e.target.value)}
            placeholder="Student Email ID *"
            className="rounded-lg border border-[#ded5e9] bg-[#faf9fc] px-3 py-2"
          />
          <input
            type="text"
            value={quickPhone}
            onChange={(e) => setQuickPhone(e.target.value)}
            placeholder="Phone Number"
            className="rounded-lg border border-[#ded5e9] bg-[#faf9fc] px-3 py-2"
          />
          <input
            type="text"
            value={quickCollege}
            onChange={(e) => setQuickCollege(e.target.value)}
            placeholder="College / City"
            className="rounded-lg border border-[#ded5e9] bg-[#faf9fc] px-3 py-2"
          />
          <button
            type="submit"
            disabled={!quickName.trim() || !EMAIL_REGEX.test(quickEmail.trim())}
            className="rounded-lg bg-[#130a24] px-3 py-2 font-bold text-white hover:bg-[#271845] disabled:opacity-45"
          >
            + Add Student Row
          </button>
        </div>
      </form>

      {/* Step 1: Paste Box & Import Controls */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-8 rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-[#7c3aed]" />
              Paste Rows from Excel / Google Sheets or Space-Separated Text
            </h2>
            <span className="text-[11px] font-semibold text-[#6f6878]">
              Smart detection: Email, Phone, Name, College &amp; Course in any order
            </span>
          </div>

          <textarea
            rows={8}
            value={rawText}
            onChange={(e) => {
              setRawText(e.target.value);
              setDispatchResult(null);
            }}
            placeholder={`Examples supported:\n1) Excel/Sheets copy (Ctrl+V):\nFull Name\tEmail\tPhone\tCollege\tCourse\n2) Simple single line in any column order:\nmadhu 8778739292 kishoresenthil31122004@gmail.com chennai`}
            className="w-full rounded-xl border border-[#ded5e9] bg-[#faf9fc] p-3.5 font-mono text-xs text-[#17131f] focus:border-[#7c3aed] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
            <div className="flex items-center gap-2 text-[#514a59]">
              <ClipboardPaste className="h-4 w-4 text-[#7c3aed]" />
              <span>
                Parsed <strong>{parsedRows.length}</strong> rows ·{' '}
                <strong className="text-emerald-700">{validRows.length} ready to import</strong>
              </span>
            </div>

            {rawText && (
              <button
                type="button"
                onClick={() => {
                  setRawText('');
                  setCourseOverrides({});
                  setDispatchResult(null);
                }}
                className="font-semibold text-rose-600 hover:underline"
              >
                Clear Sheet Input
              </button>
            )}
          </div>
        </section>

        <aside className="lg:col-span-4 rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4 text-xs">
          <h2 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
            <Mail className="h-4 w-4 text-[#7c3aed]" />
            Automation Settings
          </h2>

          <div>
            <label className="block font-bold text-[#514a59] mb-1">Target Cohort / Campaign</label>
            <select
              value={selectedCampaignId}
              onChange={(e) => setSelectedCampaignId(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-semibold"
            >
              {state.campaigns.map((cmp) => (
                <option key={cmp.id} value={cmp.id}>
                  {cmp.name} ({cmp.referenceId})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-[#514a59] mb-1">
              Default Course (when line omits Course)
            </label>
            <select
              value={defaultCourse}
              onChange={(e) => setDefaultCourse(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-semibold"
            >
              {state.courses.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.programmingEnabled ? '20 QnA + 1 Coding' : '30 QnA'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-[#514a59] mb-1">
              From Company Sender Mail ID
            </label>
            <select
              aria-label="Bulk import sender email"
              value={senderSelection}
              onChange={(e) => setSenderSelection(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-semibold"
            >
              {savedSenders.map((email) => {
                const matched = smtpAccounts.find(
                  (a) => a.email.toLowerCase() === email.toLowerCase()
                );
                return (
                  <option key={email} value={email}>
                    {email} {matched?.hasPasskey ? '(SMTP Passkey Ready ✓)' : '(Link Only / Needs Passkey)'}
                  </option>
                );
              })}
              <option value="__CUSTOM__">+ Enter Custom Company / Gmail ID...</option>
            </select>
            {senderSelection === '__CUSTOM__' && (
              <div className="mt-2 space-y-2 rounded-lg border border-[#c4b5fd] bg-[#faf7ff] p-2.5">
                <input
                  type="email"
                  value={customSenderEmail}
                  onChange={(e) => setCustomSenderEmail(e.target.value)}
                  placeholder="Sender Email (e.g. kishore31122k4@gmail.com)"
                  className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-semibold"
                />
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#671eb8]" />
                  <input
                    type="password"
                    value={customSenderPasskey}
                    onChange={(e) => setCustomSenderPasskey(e.target.value)}
                    placeholder="Gmail 16-char App Password / SMTP Passkey (optional)"
                    className="w-full rounded-lg border border-[#ded5e9] bg-white pl-8 pr-3 py-2 font-semibold"
                  />
                </div>
                <p className="text-[10px] leading-snug text-[#514a59]">
                  To send directly to the student&apos;s real Gmail inbox right now, paste this
                  sender&apos;s 16-char Google App Password (saved encrypted in SQLite). Leave empty
                  to generate &amp; copy the direct test link cleanly.
                </p>
              </div>
            )}
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-3.5">
            <input
              type="checkbox"
              checked={sendRound1Mail}
              onChange={(e) => setSendRound1Mail(e.target.checked)}
              className="mt-0.5 accent-[#7c3aed]"
            />
            <span>
              <strong className="block text-[#17131f]">
                Prepare Round 1 Links &amp; Send Queue
              </strong>
              <span className="text-[#514a59]">
                Extracts Name, Mobile, Email &amp; Domain cleanly, creates Round 1 links, then lets
                you pick <strong>Auto</strong> or <strong>Manual</strong> per student before
                clicking <strong>Send All</strong>.
              </span>
            </span>
          </label>

          <button
            type="button"
            disabled={validRows.length === 0 || importing}
            onClick={() => void handleImportAndSend()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#7c3aed] px-4 py-3 text-xs font-bold text-white hover:bg-[#671eb8] disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Send className="h-4 w-4" />
            {importing
              ? 'Preparing Imported List...'
              : `Import ${validRows.length} Student${validRows.length === 1 ? '' : 's'} into Send List`}
          </button>
        </aside>
      </div>

      {/* Step 2: Live Parsed Student Preview Grid */}
      {parsedRows.length > 0 && (
        <section className="rounded-xl border border-[#eae6f0] bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eae6f0] bg-[#faf9fc] px-5 py-3.5">
            <h2 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
              <Users className="h-4 w-4 text-[#7c3aed]" />
              Preview &amp; Course Mapping ({parsedRows.length} rows)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#eae6f0] bg-[#faf9fc] text-[11px] font-bold uppercase text-[#6f6878]">
                <tr>
                  <th className="px-4 py-2.5">Student Name</th>
                  <th className="px-4 py-2.5">Email ID</th>
                  <th className="px-4 py-2.5">Phone</th>
                  <th className="px-4 py-2.5">College / City</th>
                  <th className="px-4 py-2.5">Mapped Course (Editable)</th>
                  <th className="px-4 py-2.5">Assigned Test Rule</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eae6f0]">
                {parsedRows.map((row) => {
                  const crs = resolveCourseConfig(row.courseOrDomain, state.courses);
                  return (
                    <tr key={row.rowKey} className="hover:bg-[#faf7ff]/40">
                      <td className="px-4 py-3 font-bold text-[#17131f]">{row.fullName || '—'}</td>
                      <td className="px-4 py-3 font-mono text-[#514a59]">{row.email || '—'}</td>
                      <td className="px-4 py-3 text-[#514a59]">{row.phone}</td>
                      <td className="px-4 py-3 text-[#514a59]">{row.college}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Course for ${row.fullName}`}
                          value={crs.name}
                          onChange={(e) =>
                            setCourseOverrides((prev) => ({
                              ...prev,
                              [row.rowKey]: e.target.value,
                            }))
                          }
                          className="rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1 text-xs font-semibold text-[#17131f]"
                        >
                          {state.courses.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          label={
                            crs.programmingEnabled
                              ? '20 QnA + 1 Coding (50 Marks)'
                              : '30 QnA MCQ Only (50 Marks)'
                          }
                          tone={crs.programmingEnabled ? 'violet' : 'info'}
                        />
                      </td>
                      <td className="px-4 py-3">
                        {row.valid ? (
                          <StatusBadge
                            label={row.isExisting ? 'Existing · Re-Share Ready' : 'New · Ready'}
                            tone={row.isExisting ? 'info' : 'success'}
                          />
                        ) : (
                          <StatusBadge label={row.issue ?? 'Invalid'} tone="warning" />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Step 3: Imported Student List — Auto / Manual Modes, Delete Section & Single Send All */}
      {dispatchResult && dispatchResult.createdLogs.length > 0 && (() => {
        const currentLogs = dispatchResult.createdLogs;
        const autoCount = currentLogs.filter((l) => (sendModes[l.id] ?? 'manual') === 'auto').length;
        const manualCount = currentLogs.length - autoCount;
        const allSelected =
          currentLogs.length > 0 &&
          currentLogs.every((l) => selectedLogIds.includes(l.id));

        return (
          <section className="rounded-xl border border-emerald-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-100 bg-emerald-50 px-5 py-3.5 text-xs">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 font-bold text-emerald-950">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Imported {currentLogs.length} Student{currentLogs.length === 1 ? '' : 's'} ·{' '}
                  {autoCount} Auto · {manualCount} Manual
                </div>
                <p className="text-[11px] text-emerald-800">
                  Select <strong>Auto</strong> (server auto email) or <strong>Manual</strong> (open
                  browser draft) per student, delete unwanted rows, then click{' '}
                  <strong>Send All</strong>.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, 'auto' | 'manual'> = {};
                    currentLogs.forEach((l) => {
                      next[l.id] = 'auto';
                    });
                    setSendModes(next);
                  }}
                  className="rounded-lg border border-[#c4b5fd] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#671eb8] hover:bg-[#faf7ff]"
                >
                  All Auto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, 'auto' | 'manual'> = {};
                    currentLogs.forEach((l) => {
                      next[l.id] = 'manual';
                    });
                    setSendModes(next);
                  }}
                  className="rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#17131f] hover:bg-[#f1edf7]"
                >
                  All Manual
                </button>

                {selectedLogIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmBulkDeleteOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Selected ({selectedLogIds.length})
                  </button>
                )}

                <button
                  type="button"
                  disabled={sendingAll || currentLogs.length === 0}
                  onClick={() => void handleSendAll()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#671eb8] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sendingAll
                    ? 'Sending Queue...'
                    : `Send All (${autoCount} Auto · ${manualCount} Manual)`}
                </button>
              </div>
            </div>

            {blockedManualDrafts.length > 0 && (
              <div className="border-b border-[#ded5e9] bg-[#faf7ff] px-5 py-3 text-xs text-[#17131f] flex flex-wrap items-center gap-2">
                <span className="font-bold text-[#671eb8]">
                  Additional Manual Draft Links (click to open if held by popup settings):
                </span>
                {blockedManualDrafts.map((item) => (
                  <a
                    key={item.id}
                    href={item.gmailUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Open {item.name} Draft
                  </a>
                ))}
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#eae6f0] bg-[#faf9fc] text-[11px] font-bold uppercase text-[#6f6878]">
                  <tr>
                    <th className="px-3 py-2.5 w-9">
                      <input
                        type="checkbox"
                        aria-label="Select all imported students"
                        checked={allSelected}
                        onChange={(e) => {
                          setSelectedLogIds(
                            e.target.checked ? currentLogs.map((l) => l.id) : []
                          );
                        }}
                        className="accent-[#7c3aed]"
                      />
                    </th>
                    <th className="px-3 py-2.5">Student (Name, Mobile, Domain)</th>
                    <th className="px-3 py-2.5">From → To Mail ID</th>
                    <th className="px-3 py-2.5">Send Option</th>
                    <th className="px-3 py-2.5">Delivery &amp; Shareable URL</th>
                    <th className="px-3 py-2.5">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eae6f0]">
                  {currentLogs.map((dispatched) => {
                    const log =
                      state.communicationLogs.find((l) => l.id === dispatched.id) ?? dispatched;
                    const cand =
                      state.candidates.find((c) => c.id === log.candidateId) ??
                      dispatchResult.createdCandidates?.find((c) => c.id === log.candidateId);
                    const stu = cand
                      ? state.students.find((s) => s.id === cand.studentId)
                      : state.students.find(
                          (s) => s.email.toLowerCase() === log.recipientEmail.toLowerCase()
                        );
                    const displayName = stu?.fullName ?? log.candidateName;
                    const displayPhone = stu?.phone || 'Not provided';
                    const displayDomain = cand?.domain ?? 'Course Assigned';
                    const mode = sendModes[log.id] ?? 'manual';
                    const isChecked = selectedLogIds.includes(log.id);

                    const fullInviteUrl = `${window.location.origin}${log.actionLink ?? ''}`;
                    const gmailUrl = buildGmailComposeUrl({
                      to: log.recipientEmail,
                      subject: log.subject,
                      body: log.bodyPreview,
                    });
                    const mailtoUrl = `mailto:${encodeURIComponent(log.recipientEmail)}?subject=${encodeURIComponent(log.subject)}&body=${encodeURIComponent(log.bodyPreview)}`;
                    return (
                      <tr key={log.id} className="hover:bg-[#faf7ff]/40">
                        <td className="px-3 py-3 align-top">
                          <input
                            type="checkbox"
                            aria-label={`Select ${displayName}`}
                            checked={isChecked}
                            onChange={(e) => {
                              setSelectedLogIds((prev) =>
                                e.target.checked
                                  ? [...prev, log.id]
                                  : prev.filter((id) => id !== log.id)
                              );
                            }}
                            className="accent-[#7c3aed]"
                          />
                        </td>
                        <td className="px-3 py-3 align-top space-y-1">
                          <div className="font-bold text-[#17131f]">{displayName}</div>
                          <div className="text-[11px] font-mono text-[#514a59]">
                            Mobile: {displayPhone}
                          </div>
                          <span className="inline-block rounded-md bg-[#faf7ff] border border-[#ded5e9] px-2 py-0.5 text-[10px] font-bold text-[#671eb8]">
                            {displayDomain}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-[#514a59] align-top">
                          <span className="text-[11px] font-bold text-[#671eb8] block">
                            From: {log.senderEmail ?? savedSenders[0]}
                          </span>
                          To: {log.recipientEmail}
                        </td>
                        <td className="px-3 py-3 align-top">
                          <div className="inline-flex rounded-lg border border-[#ded5e9] bg-[#faf9fc] p-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                setSendModes((prev) => ({ ...prev, [log.id]: 'auto' }))
                              }
                              className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                mode === 'auto'
                                  ? 'bg-[#7c3aed] text-white'
                                  : 'text-[#514a59] hover:text-[#17131f]'
                              }`}
                            >
                              Auto
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSendModes((prev) => ({ ...prev, [log.id]: 'manual' }))
                              }
                              className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                                mode === 'manual'
                                  ? 'bg-emerald-600 text-white'
                                  : 'text-[#514a59] hover:text-[#17131f]'
                              }`}
                            >
                              Manual
                            </button>
                          </div>
                          <p className="mt-1 text-[10px] text-[#6f6878]">
                            {mode === 'auto' ? 'Auto via Server Mail' : 'Opens Browser Draft'}
                          </p>
                        </td>
                        <td className="px-3 py-3 space-y-1 max-w-xs align-top">
                          <StatusBadge
                            label={log.status}
                            tone={
                              log.status.startsWith('SENT VIA') ||
                              log.status.includes('OPENED IN BROWSER')
                                ? 'success'
                                : log.status.includes('READY')
                                  ? 'violet'
                                  : 'warning'
                            }
                          />
                          {log.deliveryError && (
                            <p className="text-[11px] text-amber-800">{log.deliveryError}</p>
                          )}
                          <p className="rounded border border-[#eae6f0] bg-[#faf9fc] px-2 py-1 font-mono text-[10px] text-[#514a59] break-all">
                            {fullInviteUrl}
                          </p>
                        </td>
                        <td className="px-3 py-3 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <a
                              href={gmailUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              <Mail className="h-3 w-3" />
                              Gmail Web
                            </a>
                            <button
                              type="button"
                              onClick={() => copyText(log.id, fullInviteUrl)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#ded5e9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#17131f] hover:bg-[#f1edf7]"
                            >
                              <Copy className="h-3 w-3 text-[#7c3aed]" />
                              {copiedId === log.id ? 'Copied!' : 'Copy Link'}
                            </button>
                            <a
                              href={mailtoUrl}
                              className="inline-flex items-center gap-1 rounded-md border border-[#ded5e9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#514a59] hover:bg-[#f1edf7]"
                            >
                              <Mail className="h-3 w-3" />
                              Mail App
                            </a>
                            <button
                              type="button"
                              onClick={() => setEditingLogId(log.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-[#c4b5fd] bg-[#faf7ff] px-2.5 py-1 text-[11px] font-bold text-[#671eb8] hover:bg-[#f1edf7]"
                            >
                              <Edit3 className="h-3 w-3" />
                              Edit / SMTP
                            </button>
                            {log.actionLink && (
                              <a
                                href={log.actionLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md bg-[#7c3aed] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#671eb8]"
                              >
                                <ExternalLink className="h-3 w-3" />
                                Open Test
                              </a>
                            )}
                            <button
                              type="button"
                              aria-label={`Delete ${displayName}`}
                              onClick={() =>
                                setDeleteTarget({
                                  logId: log.id,
                                  candidateId: log.candidateId,
                                  name: displayName,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3 w-3" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })()}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => {
          if (!deletingBusy) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!deleteTarget || deletingBusy) return;
          setDeletingBusy(true);
          try {
            const target = deleteTarget;
            await deleteCandidate(target.candidateId, target.name);
            setDispatchResult((prev) =>
              prev
                ? {
                    ...prev,
                    createdLogs: prev.createdLogs.filter((l) => l.id !== target.logId),
                  }
                : null
            );
            setSelectedLogIds((prev) => prev.filter((id) => id !== target.logId));
            setDeleteTarget(null);
          } finally {
            setDeletingBusy(false);
          }
        }}
        title="Delete Student from Portal & List"
        message={
          deleteTarget
            ? `Permanently delete ${deleteTarget.name} from the imported list and database? This removes their Round 1 invite, candidate profile, and logs.`
            : ''
        }
        confirmLabel={deletingBusy ? 'Deleting...' : 'Delete Permanently'}
        destructive
      />

      <ConfirmDialog
        open={confirmBulkDeleteOpen}
        onCancel={() => {
          if (!deletingBusy) setConfirmBulkDeleteOpen(false);
        }}
        onConfirm={async () => {
          if (deletingBusy || !dispatchResult || selectedLogIds.length === 0) return;
          setDeletingBusy(true);
          try {
            const logsToDelete = dispatchResult.createdLogs.filter((l) =>
              selectedLogIds.includes(l.id)
            );
            const candidateIds = Array.from(
              new Set(logsToDelete.map((l) => l.candidateId).filter(Boolean))
            );
            await bulkDeleteCandidates(candidateIds);
            setDispatchResult((prev) =>
              prev
                ? {
                    ...prev,
                    createdLogs: prev.createdLogs.filter(
                      (l) => !selectedLogIds.includes(l.id)
                    ),
                  }
                : null
            );
            setSelectedLogIds([]);
            setConfirmBulkDeleteOpen(false);
          } finally {
            setDeletingBusy(false);
          }
        }}
        title="Delete Selected Imported Students"
        message={`Permanently delete ${selectedLogIds.length} selected student(s) from the list and SQLite database?`}
        confirmLabel={deletingBusy ? 'Deleting...' : `Delete ${selectedLogIds.length} Student(s)`}
        destructive
      />

      <EmailPreviewModal
        log={state.communicationLogs.find((l) => l.id === editingLogId) ?? null}
        onClose={() => setEditingLogId(null)}
      />
    </div>
  );
};
