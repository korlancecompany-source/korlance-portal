import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Mail,
  MailWarning,
  Plus,
  Send,
  Zap,
} from 'lucide-react';
import { BRAND } from '@/assets/brand/brandConfig';
import { EmailPreviewModal } from '@/components/shared/EmailPreviewModal';
import { MetricCard } from '@/components/shared/MetricCard';
import { Modal } from '@/components/shared/Modal';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { interpolateTemplate } from '@/services/mock/portalService';
import { AutomationAction, AutomationTrigger, EmailTemplate } from '@/types/portal';
import { buildGmailComposeUrl, formatDateTime } from '@/utils/format';

const PLACEHOLDERS = [
  '{{student_name}}',
  '{{application_id}}',
  '{{company_name}}',
  '{{domain}}',
  '{{assessment_name}}',
  '{{assessment_date}}',
  '{{assessment_time}}',
  '{{assessment_link}}',
  '{{interview_date}}',
  '{{interview_time}}',
];

const TRIGGERS: AutomationTrigger[] = [
  'Student registered',
  'Application submitted',
  'Round 1 scheduled',
  'Assessment reminder time reached',
  'Test submitted',
  'Student marked selected',
  'Student marked rejected',
  'Student placed on hold',
  'Student selected for Round 2',
  'Interview scheduled',
  'Final selection approved',
];

const ACTIONS: AutomationAction[] = [
  'Generate confirmation email preview',
  'Generate assessment invitation preview',
  'Generate reminder preview',
  'Generate Round 2 invitation preview',
  'Generate rejection notification preview',
  'Generate interview invitation preview',
  'Generate final selection preview',
];

export const CommunicationsPage: React.FC<{ roleScope?: 'admin' | 'hr' }> = ({
  roleScope = 'admin',
}) => {
  const {
    state,
    updateEmailTemplate,
    toggleAutomationRule,
    createAutomationRule,
    generateManualEmailPreview,
  } = usePortal();

  const [tab, setTab] = useState<'automation' | 'templates' | 'history'>('automation');
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    state.emailTemplates[4]?.id ?? state.emailTemplates[0]?.id ?? ''
  );

  const activeTemplate = useMemo(
    () =>
      state.emailTemplates.find((t) => t.id === selectedTemplateId) ?? state.emailTemplates[0],
    [selectedTemplateId, state.emailTemplates]
  );

  const [draftSubject, setDraftSubject] = useState(activeTemplate?.subject ?? '');
  const [draftBody, setDraftBody] = useState(activeTemplate?.body ?? '');

  // Manual preview tester state
  const [testCandidateId, setTestCandidateId] = useState(state.candidates[0]?.id ?? '');
  const [newRuleOpen, setNewRuleOpen] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleTrigger, setRuleTrigger] = useState<AutomationTrigger>('Student selected for Round 2');
  const [ruleDomain, setRuleDomain] = useState('All Domains');
  const [ruleCampaign, setRuleCampaign] = useState('All Campaigns');
  const [ruleRound, setRuleRound] = useState('Round 2 Selection');
  const [ruleAction, setRuleAction] = useState<AutomationAction>(
    'Generate Round 2 invitation preview'
  );
  const [ruleTemplateId, setRuleTemplateId] = useState(state.emailTemplates[4]?.id ?? '');

  const selectTemplate = (tpl: EmailTemplate) => {
    setSelectedTemplateId(tpl.id);
    setDraftSubject(tpl.subject);
    setDraftBody(tpl.body);
  };

  const sampleVars: Record<string, string> = {
    student_name: 'Ananya Sharma',
    application_id: 'APP-2026-0101',
    company_name: state.settings.companyDisplayName || 'KORLANCE',
    domain: 'AI / Machine Learning',
    assessment_name: 'AI / Machine Learning – Practical Foundations',
    assessment_date: '2026-12-14',
    assessment_time: '10:00 IST',
    assessment_link: 'https://korlance.in/student/assessments',
    interview_date: '2026-12-16',
    interview_time: '11:00 IST',
  };

  const activeRules = state.automationRules.filter((r) => r.enabled).length;
  const disabledRules = state.automationRules.length - activeRules;
  const failedEvents = state.communicationLogs.filter(
    (l) => l.status === 'Failed Demo Event'
  ).length;

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim()) return;
    createAutomationRule({
      name: ruleName.trim(),
      trigger: ruleTrigger,
      conditionDomain: ruleDomain,
      conditionCampaignId: ruleCampaign,
      conditionRound: ruleRound,
      action: ruleAction,
      templateId: ruleTemplateId,
      enabled: true,
    });
    setRuleName('');
    setNewRuleOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Email Automation & Communications"
        subtitle="Configure workflow rules, customize message templates, and inspect generated demonstration previews."
        breadcrumbs={[{ label: roleScope === 'hr' ? 'HR' : 'Admin' }, { label: 'Communications' }]}
        actions={
          <button
            type="button"
            onClick={() => setNewRuleOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
          >
            <Plus className="h-4 w-4" />
            New Automation Rule
          </button>
        }
      />

      <div className="flex items-center gap-3 rounded-xl border border-[#c4b5fd] bg-[#faf7ff] px-4 py-3 text-xs text-[#17131f]">
        <MailWarning className="h-5 w-5 shrink-0 text-[#7c3aed]" />
        <div>
          <span className="font-extrabold uppercase text-[#671eb8]">
            NODEMAILER MULTI-SENDER SMTP READY:
          </span>{' '}
          All triggered communications persist in SQLite and send live via your configured
          company sender email + encrypted App Password in{' '}
          <strong>Settings → Communication / SMTP Vault</strong>. Accounts without a saved
          passkey are retained safely as drafts until credentials are entered.
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Total Rules"
          value={state.automationRules.length}
          icon={Zap}
          accent="violet"
        />
        <MetricCard
          label="Active Rules"
          value={activeRules}
          icon={CheckCircle2}
          accent="emerald"
        />
        <MetricCard
          label="Disabled Rules"
          value={disabledRules}
          icon={AlertTriangle}
          accent="slate"
        />
        <MetricCard
          label="Previews Generated"
          value={state.communicationLogs.length}
          icon={Mail}
          accent="sky"
        />
        <MetricCard
          label="Failed Demo Events"
          value={failedEvents}
          icon={MailWarning}
          accent="amber"
        />
      </div>

      {/* Sub-Tabs */}
      <div className="inline-flex rounded-xl border border-[#eae6f0] bg-white p-1">
        {[
          { key: 'automation', label: 'Automation Rules' },
          { key: 'templates', label: 'Template Editor' },
          { key: 'history', label: `Communication Log (${state.communicationLogs.length})` },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as typeof tab)}
            className={`rounded-lg px-4 py-2 text-xs font-bold ${
              tab === item.key
                ? 'bg-[#7c3aed] text-white'
                : 'text-[#514a59] hover:bg-[#faf9fc]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'automation' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-3">
            {state.automationRules.map((rule) => {
              const tpl = state.emailTemplates.find((t) => t.id === rule.templateId);
              return (
                <div
                  key={rule.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#eae6f0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#17131f]">{rule.name}</h3>
                      <StatusBadge
                        label={rule.enabled ? 'Active' : 'Disabled'}
                        tone={rule.enabled ? 'success' : 'neutral'}
                        dot
                      />
                    </div>
                    <p className="text-xs text-[#514a59]">
                      <strong>WHEN:</strong> {rule.trigger} · <strong>IF:</strong>{' '}
                      {rule.conditionDomain} / {rule.conditionRound}
                    </p>
                    <p className="text-xs text-[#671eb8] font-semibold">
                      <strong>THEN:</strong> {rule.action} ({tpl?.name ?? 'Template'})
                    </p>
                    {rule.lastTriggeredAt && (
                      <p className="text-[11px] text-[#81798a]">
                        Last triggered: {formatDateTime(rule.lastTriggeredAt)}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleAutomationRule(rule.id)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-bold shrink-0 ${
                      rule.enabled
                        ? 'border border-[#ded5e9] bg-white text-[#514a59] hover:bg-[#f1edf7]'
                        : 'bg-[#7c3aed] text-white hover:bg-[#671eb8]'
                    }`}
                  >
                    {rule.enabled ? 'Disable Rule' : 'Enable Rule'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Interactive Test Preview Generator */}
          <div className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4 h-fit">
            <h2 className="text-sm font-bold text-[#17131f]">Test Preview Generator</h2>
            <p className="text-xs text-[#6f6878]">
              Select any candidate and template to generate a demonstration email preview and record
              it in the communication log.
            </p>
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">Candidate</label>
              <select
                value={testCandidateId}
                onChange={(e) => setTestCandidateId(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-semibold"
              >
                {state.candidates.map((c) => {
                  const stu = state.students.find((s) => s.id === c.studentId);
                  return (
                    <option key={c.id} value={c.id}>
                      {stu?.fullName ?? c.applicationId} ({c.domain})
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">Template</label>
              <select
                value={selectedTemplateId}
                onChange={(e) => {
                  const tpl = state.emailTemplates.find((t) => t.id === e.target.value);
                  if (tpl) selectTemplate(tpl);
                }}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-semibold"
              >
                {state.emailTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => generateManualEmailPreview(testCandidateId, selectedTemplateId)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#7c3aed] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              <Send className="h-3.5 w-3.5" />
              Generate Email Preview
            </button>
          </div>
        </div>
      )}

      {tab === 'templates' && activeTemplate && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Template List */}
          <div className="lg:col-span-3 rounded-xl border border-[#eae6f0] bg-white p-3 space-y-1 h-fit">
            <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#6f6878]">
              Email Templates ({state.emailTemplates.length})
            </p>
            {state.emailTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => selectTemplate(tpl)}
                className={`w-full rounded-lg px-3 py-2 text-left text-xs font-bold transition-colors ${
                  tpl.id === activeTemplate.id
                    ? 'bg-[#7c3aed] text-white'
                    : 'text-[#514a59] hover:bg-[#faf7ff]'
                }`}
              >
                {tpl.name}
              </button>
            ))}
          </div>

          {/* Editor */}
          <div className="lg:col-span-5 rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#17131f]">{activeTemplate.name}</h2>
              <StatusBadge label="Editable Draft" tone="violet" />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">Subject Line</label>
              <input
                value={draftSubject}
                onChange={(e) => setDraftSubject(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs font-semibold"
              />
            </div>

            <div>
              <p className="text-[11px] font-bold text-[#6f6878] mb-1.5">
                Insert Placeholder Variable
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PLACEHOLDERS.map((ph) => (
                  <button
                    key={ph}
                    type="button"
                    onClick={() => setDraftBody((prev) => `${prev}${prev.endsWith(' ') ? '' : ' '}${ph}`)}
                    className="rounded-md border border-[#ded5e9] bg-[#faf7ff] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#671eb8] hover:bg-[#f1edf7]"
                  >
                    {ph}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">Email Body</label>
              <textarea
                rows={10}
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] p-3 text-xs leading-relaxed"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                updateEmailTemplate({
                  ...activeTemplate,
                  subject: draftSubject,
                  body: draftBody,
                })
              }
              className="w-full rounded-lg bg-[#7c3aed] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              Save Template Draft
            </button>
          </div>

          {/* Live Preview */}
          <div className="lg:col-span-4 rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3 h-fit">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#17131f]">Live Preview</h2>
              <StatusBadge label="SMTP LIVE TEMPLATE" tone="violet" />
            </div>
            <div className="rounded-lg border border-[#ded5e9] bg-[#faf9fc] overflow-hidden">
              <div className="border-b border-[#eae6f0] bg-[#faf7ff] px-3.5 py-2.5">
                <p className="text-[10px] font-bold uppercase text-[#6f6878]">Subject</p>
                <p className="text-xs font-bold text-[#17131f]">
                  {interpolateTemplate(draftSubject, sampleVars)}
                </p>
              </div>
              <div className="whitespace-pre-wrap p-3.5 text-xs leading-relaxed text-[#17131f]">
                {interpolateTemplate(draftBody, sampleVars)}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="space-y-3">
          {state.communicationLogs.map((log) => (
            <div
              key={log.id}
              className="rounded-xl border border-[#eae6f0] bg-white p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-[#17131f]">
                    {log.candidateName} ({log.recipientEmail})
                  </span>
                  <span className="mx-2 text-[#c9c1d5]">•</span>
                  <span className="text-xs font-semibold text-[#671eb8]">{log.templateName}</span>
                  {log.senderEmail && (
                    <span className="ml-2 rounded-md border border-[#ded5e9] bg-[#faf7ff] px-2 py-0.5 text-[11px] font-semibold text-[#671eb8]">
                      From: {log.senderEmail}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={log.status} tone="warning" />
                  <span className="text-[11px] text-[#81798a]">
                    {formatDateTime(log.createdAt)}
                  </span>
                </div>
              </div>
              <p className="text-xs font-bold text-[#17131f]">Subject: {log.subject}</p>
              <p className="whitespace-pre-wrap rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3 text-xs text-[#514a59]">
                {log.bodyPreview}
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <a
                  href={buildGmailComposeUrl({
                    to: log.recipientEmail,
                    subject: log.subject,
                    body: log.bodyPreview,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Send via Gmail Web
                </a>
                <button
                  type="button"
                  onClick={() => setEditingLogId(log.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-bold text-[#514a59] hover:bg-[#f1edf7]"
                >
                  <Edit3 className="h-3.5 w-3.5 text-[#7c3aed]" />
                  Change Sender / Edit Mail
                </button>
                {log.actionLink && (
                  <button
                    type="button"
                    onClick={() => window.open(log.actionLink!, '_blank', 'noopener,noreferrer')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#671eb8]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {log.actionLabel ?? 'Open Student Portal Link'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit / Resend Communication Log Modal */}
      <EmailPreviewModal
        log={state.communicationLogs.find((l) => l.id === editingLogId) ?? null}
        onClose={() => setEditingLogId(null)}
      />

      {/* New Automation Rule Modal */}
      <Modal
        open={newRuleOpen}
        onClose={() => setNewRuleOpen(false)}
        title="Create Email Automation Rule"
        size="md"
      >
        <form onSubmit={handleSaveRule} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Rule Name *</label>
            <input
              required
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="e.g. AI/ML Round 2 Invitation Preview"
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Trigger Event</label>
            <select
              value={ruleTrigger}
              onChange={(e) => setRuleTrigger(e.target.value as AutomationTrigger)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
            >
              {TRIGGERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Condition: Domain</label>
              <select
                value={ruleDomain}
                onChange={(e) => setRuleDomain(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
              >
                <option value="All Domains">All Domains</option>
                {BRAND.domains.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Condition: Campaign</label>
              <select
                value={ruleCampaign}
                onChange={(e) => setRuleCampaign(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
              >
                <option value="All Campaigns">All Campaigns</option>
                {state.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Condition: Round</label>
            <input
              value={ruleRound}
              onChange={(e) => setRuleRound(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Automation Action</label>
            <select
              value={ruleAction}
              onChange={(e) => setRuleAction(e.target.value as AutomationAction)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
            >
              {ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Email Template</label>
            <select
              value={ruleTemplateId}
              onChange={(e) => setRuleTemplateId(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
            >
              {state.emailTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewRuleOpen(false)}
              className="rounded-lg border border-[#ded5e9] px-4 py-2 font-bold text-[#514a59]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white"
            >
              Create Rule
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
