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
  UserPlus,
  Users,
} from 'lucide-react';
import { EmailPreviewModal } from '@/components/shared/EmailPreviewModal';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { resolveCourseConfig } from '@/data/mock/courseCatalog';
import { CommunicationLog } from '@/types/portal';
import { buildGmailComposeUrl } from '@/utils/format';

interface ParsedImportRow {
  rowKey: string;
  fullName: string;
  email: string;
  phone: string;
  college: string;
  courseOrDomain: string;
  academicYear: string;
  graduationYear: number;
  valid: boolean;
  isExisting: boolean;
  issue?: string;
}

const SAMPLE_EXCEL_TSV = `Full Name\tEmail\tPhone\tCollege\tCourse\tAcademic Year\tGraduation Year
Srinivas Kulkarni\tsrinivas.k@example.com\t+91 98490 55101\tCBIT Hyderabad\tFull Stack Web Development\t4th Year\t2027
Niharika Joshi\tniharika.j@example.com\t+91 98450 55102\tRVCE Bengaluru\tPython with Data Science\t3rd Year\t2028
Pranav Nair\tpranav.nair@example.com\t+91 94470 55103\tNIT Calicut\tHybrid Electric Vehicles\t4th Year\t2027
Deepika Verma\tdeepika.v@example.com\t+91 98200 55104\tCOEP Pune\tVLSI\t4th Year\t2027`;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function splitStructuredLine(line: string): string[] | null {
  if (line.includes('\t')) return line.split('\t').map((v) => v.trim());
  if (line.includes(',')) return line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
  if (line.includes(';')) return line.split(';').map((v) => v.trim());
  if (line.includes('|')) return line.split('|').map((v) => v.trim());
  return null;
}

function parseFreeformLine(
  line: string,
  defaultCourse: string,
  courses: ReturnType<typeof usePortal>['state']['courses']
): {
  fullName: string;
  email: string;
  phone: string;
  college: string;
  rawCourse: string;
  academicYear: string;
  graduationYear: number;
} {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  const emailIdx = tokens.findIndex((t) => EMAIL_REGEX.test(t));
  const email = emailIdx >= 0 ? tokens[emailIdx] : '';

  const phoneIdx = tokens.findIndex(
    (t, idx) => idx !== emailIdx && /^\+?\d[\d-]{7,14}$/.test(t.replace(/[()]/g, ''))
  );
  const phone = phoneIdx >= 0 ? tokens[phoneIdx] : 'Not provided';

  const gradIdx = tokens.findIndex(
    (t, idx) => idx !== emailIdx && idx !== phoneIdx && /^20[2-3]\d$/.test(t)
  );
  const graduationYear = gradIdx >= 0 ? Number(tokens[gradIdx]) : 2027;

  // Remaining descriptive words (name / college)
  const used = new Set([emailIdx, phoneIdx, gradIdx].filter((i) => i >= 0));
  const remaining = tokens
    .map((t, idx) => ({ t, idx }))
    .filter((item) => !used.has(item.idx));

  // Check if any trailing tokens match a course keyword explicitly
  let matchedCourse = defaultCourse;
  const fullLower = line.toLowerCase();
  const matchedCourseObj = courses.find(
    (c) =>
      fullLower.includes(c.name.toLowerCase()) ||
      c.aliases?.some((a) => a.length > 2 && fullLower.includes(a.toLowerCase()))
  );
  if (matchedCourseObj) {
    matchedCourse = matchedCourseObj.name;
  }

  // Name: tokens appearing before email/phone, or the very first remaining token
  const anchor = Math.min(
    emailIdx >= 0 ? emailIdx : tokens.length,
    phoneIdx >= 0 ? phoneIdx : tokens.length
  );
  const beforeContact = remaining.filter((r) => r.idx < anchor).map((r) => r.t);
  const afterContact = remaining.filter((r) => r.idx > anchor).map((r) => r.t);

  const fullName =
    beforeContact.length > 0
      ? beforeContact.join(' ')
      : afterContact.length > 0
        ? afterContact[0]
        : email
          ? email.split('@')[0]
          : '';
  const college =
    beforeContact.length > 0 && afterContact.length > 0
      ? afterContact.join(' ')
      : afterContact.length > 1
        ? afterContact.slice(1).join(' ')
        : 'Campus / Direct Intake';

  return {
    fullName,
    email,
    phone,
    college,
    rawCourse: matchedCourse,
    academicYear: '4th Year',
    graduationYear,
  };
}

export const HrBulkImportPage: React.FC = () => {
  const { state, bulkImportStudentsAndSendRound1 } = usePortal();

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
  const [dispatchResult, setDispatchResult] = useState<{
    importedCount: number;
    skippedDuplicates: number;
    dispatchedCount?: number;
    draftCount?: number;
    createdLogs: CommunicationLog[];
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const existingEmails = useMemo(
    () => new Set(state.students.map((s) => s.email.toLowerCase().trim())),
    [state.students]
  );

  const parsedRows = useMemo<ParsedImportRow[]>(() => {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return [];

    const structuredFirst = splitStructuredLine(lines[0]);
    const firstCells = (structuredFirst ?? lines[0].split(/\s+/)).map((c) => c.toLowerCase());
    const hasHeader =
      firstCells.some((c) => c === 'email' || c.includes('email id')) &&
      firstCells.some((c) => c.includes('name'));

    const colIdx = {
      name: hasHeader ? firstCells.findIndex((c) => c.includes('name')) : -1,
      email: hasHeader ? firstCells.findIndex((c) => c.includes('mail')) : -1,
      phone: hasHeader ? firstCells.findIndex((c) => c.includes('phone') || c.includes('mobile')) : -1,
      college: hasHeader ? firstCells.findIndex((c) => c.includes('college') || c.includes('univ') || c.includes('city')) : -1,
      course: hasHeader
        ? firstCells.findIndex((c) => c.includes('course') || c.includes('domain') || c.includes('track'))
        : -1,
      year: hasHeader ? firstCells.findIndex((c) => c.includes('academic')) : -1,
      grad: hasHeader ? firstCells.findIndex((c) => c.includes('grad')) : -1,
    };

    const dataLines = hasHeader ? lines.slice(1) : lines;
    return dataLines.map((line, idx) => {
      const structured = splitStructuredLine(line);
      let fullName = '';
      let email = '';
      let phone = 'Not provided';
      let college = 'Campus / Direct Intake';
      let rawCourse = defaultCourse;
      let academicYear = '4th Year';
      let graduationYear = 2027;

      if (structured && structured.length >= 2) {
        if (hasHeader && colIdx.email >= 0 && EMAIL_REGEX.test(structured[colIdx.email] ?? '')) {
          fullName = (structured[colIdx.name >= 0 ? colIdx.name : 0] ?? '').trim();
          email = (structured[colIdx.email] ?? '').trim();
          phone = (colIdx.phone >= 0 ? structured[colIdx.phone] : '') || 'Not provided';
          college = (colIdx.college >= 0 ? structured[colIdx.college] : '') || 'Imported Campus List';
          rawCourse = (colIdx.course >= 0 ? structured[colIdx.course] : '') || defaultCourse;
          academicYear = (colIdx.year >= 0 ? structured[colIdx.year] : '') || '4th Year';
          const gradRaw = Number(colIdx.grad >= 0 ? structured[colIdx.grad] : 2027);
          graduationYear = Number.isFinite(gradRaw) && gradRaw > 2020 ? gradRaw : 2027;
        } else {
          // Even in tab/comma sheets without headers, detect email & phone cleanly in any column order
          const free = parseFreeformLine(structured.join(' '), defaultCourse, state.courses);
          const structEmailIdx = structured.findIndex((c) => EMAIL_REGEX.test(c));
          email = structEmailIdx >= 0 ? structured[structEmailIdx] : free.email;
          fullName =
            structEmailIdx === 1 && structured[0]
              ? structured[0]
              : free.fullName;
          phone = structured.find((c, i) => i !== structEmailIdx && /^\+?\d[\d\s-]{7,15}$/.test(c)) || free.phone;
          const restCols = structured.filter(
            (c) => c && c !== email && c !== phone && c !== fullName
          );
          college = restCols[0] || free.college;
          rawCourse = restCols[1] || free.rawCourse || defaultCourse;
          academicYear = restCols[2] || '4th Year';
          const gradNum = Number(restCols[3]);
          graduationYear = Number.isFinite(gradNum) && gradNum > 2020 ? gradNum : free.graduationYear;
        }
      } else {
        const parsed = parseFreeformLine(line, defaultCourse, state.courses);
        fullName = parsed.fullName;
        email = parsed.email;
        phone = parsed.phone;
        college = parsed.college;
        rawCourse = parsed.rawCourse;
        academicYear = parsed.academicYear;
        graduationYear = parsed.graduationYear;
      }

      const rowKey = `${idx}-${email}`;
      const resolvedCourse = resolveCourseConfig(
        courseOverrides[rowKey] ?? rawCourse,
        state.courses
      ).name;

      const emailValid = EMAIL_REGEX.test(email);
      const isExisting = emailValid && existingEmails.has(email.toLowerCase());
      const valid = Boolean(fullName.trim()) && emailValid;

      let issue: string | undefined;
      if (!emailValid) issue = 'Valid email ID not found on line';
      else if (!fullName.trim()) issue = 'Missing name';

      return {
        rowKey,
        fullName,
        email,
        phone,
        college,
        courseOrDomain: resolvedCourse,
        academicYear,
        graduationYear,
        valid,
        isExisting,
        issue,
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
    try {
      const chosenSender =
        senderSelection === '__CUSTOM__' ? customSenderEmail.trim() : senderSelection;
      const summary = await bulkImportStudentsAndSendRound1({
        campaignId: selectedCampaignId,
        sendRound1Mail,
        senderEmail: chosenSender || savedSenders[0],
        senderPasskey:
          senderSelection === '__CUSTOM__' && customSenderPasskey.trim()
            ? customSenderPasskey.trim()
            : undefined,
        rows: validRows,
      });
      setDispatchResult(summary);
    } finally {
      setImporting(false);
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
                Auto-Generate &amp; Send Round 1 Test Link
              </strong>
              <span className="text-[#514a59]">
                Matches course test rule (20+1 Coding or 30 QnA) and generates unique Round 1 invite
                link + mail dispatch.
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
              ? 'Generating Links & Dispatching...'
              : `Import ${validRows.length} Student${validRows.length === 1 ? '' : 's'} & Send Round 1 Mail`}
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

      {/* Step 3: Dispatched Round 1 Links Table */}
      {dispatchResult && (
        <section className="rounded-xl border border-emerald-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 bg-emerald-50 px-5 py-3.5 text-xs">
            <div className="flex items-center gap-2 font-bold text-emerald-950">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Processed {dispatchResult.importedCount} Student
              {dispatchResult.importedCount === 1 ? '' : 's'} &amp; Generated{' '}
              {dispatchResult.createdLogs.length} Direct Round 1 Invite Link
              {dispatchResult.createdLogs.length === 1 ? '' : 's'}
            </div>
            <StatusBadge
              label={
                (dispatchResult.dispatchedCount ?? 0) > 0
                  ? `${dispatchResult.dispatchedCount} Sent Live via SMTP`
                  : 'Links Ready · Copy or Enter Sender App Password'
              }
              tone={(dispatchResult.dispatchedCount ?? 0) > 0 ? 'success' : 'violet'}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#eae6f0] bg-[#faf9fc] text-[11px] font-bold uppercase text-[#6f6878]">
                <tr>
                  <th className="px-4 py-2.5">Student</th>
                  <th className="px-4 py-2.5">From → To Mail ID</th>
                  <th className="px-4 py-2.5">Delivery &amp; Shareable URL</th>
                  <th className="px-4 py-2.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eae6f0]">
                {dispatchResult.createdLogs.map((dispatched) => {
                  const log =
                    state.communicationLogs.find((l) => l.id === dispatched.id) ?? dispatched;
                  const fullInviteUrl = `${window.location.origin}${log.actionLink ?? ''}`;
                  const gmailUrl = buildGmailComposeUrl({
                    to: log.recipientEmail,
                    subject: log.subject,
                    body: log.bodyPreview,
                  });
                  const mailtoUrl = `mailto:${encodeURIComponent(log.recipientEmail)}?subject=${encodeURIComponent(log.subject)}&body=${encodeURIComponent(log.bodyPreview)}`;
                  return (
                    <tr key={log.id} className="hover:bg-[#faf7ff]/40">
                      <td className="px-4 py-3 font-bold text-[#17131f]">{log.candidateName}</td>
                      <td className="px-4 py-3 font-mono text-[#514a59]">
                        <span className="text-[11px] font-bold text-[#671eb8] block">
                          From: {log.senderEmail ?? savedSenders[0]}
                        </span>
                        To: {log.recipientEmail}
                      </td>
                      <td className="px-4 py-3 space-y-1 max-w-md">
                        <StatusBadge
                          label={log.status}
                          tone={log.status.startsWith('SENT VIA') ? 'success' : 'warning'}
                        />
                        {log.deliveryError && (
                          <p className="text-[11px] text-amber-800">{log.deliveryError}</p>
                        )}
                        <p className="rounded border border-[#eae6f0] bg-[#faf9fc] px-2 py-1 font-mono text-[10px] text-[#514a59] break-all">
                          {fullInviteUrl}
                        </p>
                      </td>
                      <td className="px-4 py-3">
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
                            {copiedId === log.id ? 'Copied URL!' : 'Copy Link'}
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
                            Edit / SMTP Send
                          </button>
                          {log.actionLink && (
                            <a
                              href={log.actionLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-md bg-[#7c3aed] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#671eb8]"
                            >
                              <ExternalLink className="h-3 w-3" />
                              Open Test (New Tab)
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <EmailPreviewModal
        log={state.communicationLogs.find((l) => l.id === editingLogId) ?? null}
        onClose={() => setEditingLogId(null)}
      />
    </div>
  );
};
