import React, { useEffect, useState } from 'react';
import { Check, CheckCircle, Copy, Edit3, ExternalLink, Link2, Mail, MailWarning, Send } from 'lucide-react';
import { Modal } from './Modal';
import { usePortal } from '@/context/PortalContext';
import { CommunicationLog } from '@/types/portal';
import { buildGmailComposeUrl, buildOutlookComposeUrl, formatDateTime } from '@/utils/format';

interface EmailPreviewModalProps {
  log: CommunicationLog | null;
  onClose: () => void;
}

export const EmailPreviewModal: React.FC<EmailPreviewModalProps> = ({ log, onClose }) => {
  const { state, updateCommunicationLog } = usePortal();
  const [copied, setCopied] = useState(false);

  const savedSenders =
    state.settings.senderEmails && state.settings.senderEmails.length > 0
      ? state.settings.senderEmails
      : [state.settings.contactEmail || 'contact@korlance.in'];

  const [useCustomSender, setUseCustomSender] = useState(false);
  const [selectedSender, setSelectedSender] = useState(savedSenders[0]);
  const [customSender, setCustomSender] = useState('');
  const [customSenderPasskey, setCustomSenderPasskey] = useState('');
  const [saveCustomToCompany, setSaveCustomToCompany] = useState(true);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [bodyPreview, setBodyPreview] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!log) return;
    const initialSender = log.senderEmail || savedSenders[0];
    const inSaved = savedSenders.some(
      (s) => s.toLowerCase() === initialSender.toLowerCase()
    );
    setUseCustomSender(!inSaved);
    setSelectedSender(inSaved ? initialSender : savedSenders[0]);
    setCustomSender(inSaved ? '' : initialSender);
    setRecipientEmail(log.recipientEmail);
    setSubject(log.subject);
    setBodyPreview(log.bodyPreview);
    setSavedNotice(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [log?.id]);

  if (!log) return null;

  const activeSenderEmail = (useCustomSender ? customSender : selectedSender).trim();
  const fullActionUrl = log.actionLink
    ? log.actionLink.startsWith('http')
      ? log.actionLink
      : `${window.location.origin}${log.actionLink}`
    : null;

  const handleCopyLink = async () => {
    if (!fullActionUrl) return;
    try {
      await navigator.clipboard.writeText(fullActionUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleSaveAndDispatch = async (shouldClose: boolean) => {
    setSending(true);
    try {
      await updateCommunicationLog(log.id, {
        senderEmail: activeSenderEmail || savedSenders[0],
        senderPasskey: customSenderPasskey.trim() || undefined,
        recipientEmail,
        subject,
        bodyPreview,
        saveSenderToSettings: useCustomSender && saveCustomToCompany,
      });
      setSavedNotice(true);
      if (shouldClose) onClose();
    } finally {
      setSending(false);
    }
  };

  const gmailHref = buildGmailComposeUrl({
    to: recipientEmail,
    subject,
    body: bodyPreview,
  });
  const outlookHref = buildOutlookComposeUrl({
    to: recipientEmail,
    subject,
    body: bodyPreview,
  });

  const handleCopyFullMessage = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${bodyPreview}`);
      setSavedNotice(true);
    } catch {
      // ignore
    }
  };

  const mailtoHref = `mailto:${encodeURIComponent(recipientEmail)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(bodyPreview)}`;

  return (
    <Modal
      open={Boolean(log)}
      onClose={onClose}
      title="Compose & Send Mail"
      description="Send with 1 click via signed-in Gmail Web (zero passwords), or configure automated API / SMTP dispatch."
      size="lg"
      footer={
        <>
          <a
            href={gmailHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Mail className="h-3.5 w-3.5" />
            Send via Gmail Web (Easy)
          </a>
          <a
            href={outlookHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-bold text-[#514a59] hover:bg-[#f1edf7]"
          >
            Outlook Web
          </a>
          <a
            href={mailtoHref}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-bold text-[#514a59] hover:bg-[#f1edf7]"
          >
            Mail App
          </a>
          <button
            type="button"
            onClick={() => void handleCopyFullMessage()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-bold text-[#514a59] hover:bg-[#f1edf7]"
          >
            <Copy className="h-3.5 w-3.5" />
            Copy Message
          </button>
          {log.actionLink && (
            <button
              type="button"
              onClick={() => window.open(log.actionLink!, '_blank', 'noopener,noreferrer')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c4b5fd] bg-[#faf7ff] px-3 py-2 text-xs font-bold text-[#671eb8] hover:bg-[#f1edf7]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {log.actionLabel ?? 'Open Student Portal Link'}
            </button>
          )}
          <button
            type="button"
            disabled={sending}
            onClick={() => void handleSaveAndDispatch(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8] disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? 'Sending...' : 'Save & Auto-Send (Gateway/SMTP)'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div
          className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${
            log.status.startsWith('SENT VIA')
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-amber-300 bg-amber-50 text-amber-900'
          }`}
        >
          <MailWarning className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold tracking-wide uppercase">{log.status}</div>
            {log.deliveryError && (
              <p className="mt-0.5 text-[11px] font-medium">{log.deliveryError}</p>
            )}
          </div>
        </div>

        {/* Sender & Recipient Selector */}
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-4 text-xs sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-bold text-[#17131f]">
                From Company Sender Mail ID ({savedSenders.length} configured)
              </label>
              <button
                type="button"
                onClick={() => setUseCustomSender((v) => !v)}
                className="inline-flex items-center gap-1 font-bold text-[#671eb8] hover:underline"
              >
                <Edit3 className="h-3 w-3" />
                {useCustomSender ? 'Choose from Saved Senders' : 'Enter Custom Sender Mail ID'}
              </button>
            </div>

            {!useCustomSender ? (
              <select
                aria-label="Company sender mail ID"
                value={selectedSender}
                onChange={(e) => setSelectedSender(e.target.value)}
                className="w-full rounded-lg border border-[#c4b5fd] bg-white px-3 py-2 font-semibold text-[#17131f] focus:border-[#7c3aed] focus:outline-none"
              >
                {savedSenders.map((email) => (
                  <option key={email} value={email}>
                    {email}
                  </option>
                ))}
              </select>
            ) : (
              <div className="space-y-1.5">
                <input
                  type="email"
                  value={customSender}
                  onChange={(e) => setCustomSender(e.target.value)}
                  placeholder="Enter sender email (e.g. kishore31122k4@gmail.com)"
                  className="w-full rounded-lg border border-[#c4b5fd] bg-white px-3 py-2 font-semibold text-[#17131f] focus:border-[#7c3aed] focus:outline-none"
                />
                <input
                  type="password"
                  value={customSenderPasskey}
                  onChange={(e) => setCustomSenderPasskey(e.target.value)}
                  placeholder="Optional: Gmail / SMTP 16-char App Password to send live"
                  className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs text-[#17131f] focus:border-[#7c3aed] focus:outline-none"
                />
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#514a59]">
                  <input
                    type="checkbox"
                    checked={saveCustomToCompany}
                    onChange={(e) => setSaveCustomToCompany(e.target.checked)}
                    className="accent-[#7c3aed]"
                  />
                  Save this Mail ID to company sender list for future emails
                </label>
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold text-[#6f6878] mb-1">
              To Student ({log.candidateName})
            </label>
            <input
              type="email"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 font-semibold text-[#17131f]"
            />
          </div>

          <div className="flex flex-col justify-end space-y-1">
            <div>
              <span className="font-semibold text-[#6f6878]">Time (12h AM/PM):</span>{' '}
              <span className="font-semibold text-[#17131f]">{formatDateTime(log.createdAt)}</span>
            </div>
            <div>
              <span className="font-semibold text-[#6f6878]">Rule:</span>{' '}
              <span className="font-semibold text-[#671eb8]">{log.ruleName}</span>
            </div>
          </div>
        </div>

        {fullActionUrl && (
          <div className="rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#671eb8]">
                <Link2 className="h-3.5 w-3.5" />
                Direct Student Access Link (No Login Required)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1 rounded-md border border-[#ded5e9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#17131f] hover:bg-[#f1edf7]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy Link
                    </>
                  )}
                </button>
                <a
                  href={log.actionLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md bg-[#130a24] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#271845]"
                >
                  <ExternalLink className="h-3 w-3" />
                  New Tab
                </a>
              </div>
            </div>
            <p className="rounded-md bg-white border border-[#eae6f0] px-2.5 py-1.5 font-mono text-[11px] text-[#514a59] break-all">
              {fullActionUrl}
            </p>
          </div>
        )}

        {/* Editable Subject & Message Body */}
        <div className="rounded-xl border border-[#ded5e9] bg-white overflow-hidden">
          <div className="border-b border-[#eae6f0] bg-[#faf7ff] px-4 py-3 space-y-1">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6f6878]">
              Email Subject (Editable)
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-sm font-bold text-[#17131f] focus:border-[#7c3aed] focus:outline-none"
            />
          </div>
          <div className="p-4 space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6f6878]">
              Email Message Body (Editable)
            </label>
            <textarea
              rows={7}
              value={bodyPreview}
              onChange={(e) => setBodyPreview(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-[#faf9fc] p-3 text-xs leading-relaxed text-[#17131f] focus:border-[#7c3aed] focus:outline-none"
            />
            {savedNotice && (
              <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                <CheckCircle className="h-3.5 w-3.5" />
                Draft changes and sender email updated cleanly!
              </p>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
