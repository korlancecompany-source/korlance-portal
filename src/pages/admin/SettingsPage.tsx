import React, { useState } from 'react';
import {
  Copy,
  Database,
  Download,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { BRAND } from '@/assets/brand/brandConfig';
import { ConfirmDialog } from '@/components/shared/Modal';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { formatDateTime } from '@/utils/format';

const APPS_SCRIPT_CODE = `function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  MailApp.sendEmail({
    to: data.to,
    subject: data.subject,
    body: data.text
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export const SettingsPage: React.FC = () => {
  const {
    state,
    updateSettings,
    createStaffUser,
    updateStaffUser,
    upsertSmtpAccount,
    verifySmtpAccount,
    sendTestSmtpMail,
    deleteSmtpAccount,
    saveMailGateway,
    testMailGateway,
    purgeAllStudents,
    restoreDatabaseSnapshot,
    pushToast,
  } = usePortal();

  const [tab, setTab] = useState<
    'general' | 'users' | 'examination' | 'communication' | 'security' | 'data'
  >('general');
  const [confirmPurgeOpen, setConfirmPurgeOpen] = useState(false);

  // Staff Credentials Form
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [staffRole, setStaffRole] = useState<'hr' | 'admin'>('hr');
  const [staffTitle, setStaffTitle] = useState('HR & Talent Coordinator');
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetNewPass, setResetNewPass] = useState('');

  // Multi-Sender Company SMTP + Passkey Form
  const [smtpLabel, setSmtpLabel] = useState('KORLANCE HR Desk');
  const [smtpEmail, setSmtpEmail] = useState('');
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState(465);
  const [smtpSecure, setSmtpSecure] = useState(true);
  const [smtpAuthUser, setSmtpAuthUser] = useState('');
  const [smtpPasskey, setSmtpPasskey] = useState('');
  const [smtpDefault, setSmtpDefault] = useState(true);
  const [testRecipient, setTestRecipient] = useState('');

  // Easy Non-SMTP Gateway State (Google Apps Script / Resend API)
  const [gatewayMode, setGatewayMode] = useState<'smtp' | 'apps_script' | 'resend'>(
    state.settings.emailTransportMode ?? 'smtp'
  );
  const [appsScriptUrl, setAppsScriptUrl] = useState(
    state.settings.appsScriptWebhookUrl ?? ''
  );
  const [resendApiKey, setResendApiKey] = useState('');
  const [resendFromEmail, setResendFromEmail] = useState(
    state.settings.resendFromEmail || 'onboarding@resend.dev'
  );
  const [gatewayTestTo, setGatewayTestTo] = useState('');

  const [companyDisplayName, setCompanyDisplayName] = useState(state.settings.companyDisplayName);
  const [tagline, setTagline] = useState(state.settings.tagline);
  const [contactEmail, setContactEmail] = useState(state.settings.contactEmail);
  const [brandTheme, setBrandTheme] = useState(state.settings.brandTheme);
  const [defaultExamDuration, setDefaultExamDuration] = useState(state.settings.defaultExamDuration);
  const [defaultCameraRequired, setDefaultCameraRequired] = useState(
    state.settings.defaultCameraRequired
  );
  const [defaultFullscreenRequired, setDefaultFullscreenRequired] = useState(
    state.settings.defaultFullscreenRequired
  );
  const [defaultInstructions, setDefaultInstructions] = useState(
    state.settings.defaultInstructions
  );
  const [notifyOnSubmission, setNotifyOnSubmission] = useState(state.settings.notifyOnSubmission);
  const [notifyOnProctoringAlert, setNotifyOnProctoringAlert] = useState(
    state.settings.notifyOnProctoringAlert
  );

  const exportFullJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `korlance-demo-state-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ title: 'Demo JSON snapshot exported', variant: 'success' });
  };

  const handleRestoreSnapshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await restoreDatabaseSnapshot(parsed);
    } catch (err) {
      pushToast({
        title: 'Invalid Backup File',
        description: err instanceof Error ? err.message : 'Unable to read backup JSON.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Settings & Configuration"
        subtitle="Manage Admin & HR logins, company sender Mail IDs & SMTP passkeys, branding, examination defaults, and SQLite database controls."
        breadcrumbs={[{ label: 'Admin', to: '/admin/dashboard' }, { label: 'Settings' }]}
      />

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#eae6f0] bg-white p-1.5">
        {[
          { key: 'general', label: 'General', icon: Settings },
          { key: 'users', label: 'User Management', icon: Users },
          { key: 'examination', label: 'Examination', icon: ShieldAlert },
          { key: 'communication', label: 'Communication', icon: Mail },
          { key: 'security', label: 'Security Policy', icon: Lock },
          { key: 'data', label: 'Database & Purge', icon: Database },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold ${
                tab === item.key
                  ? 'bg-[#7c3aed] text-white'
                  : 'text-[#514a59] hover:bg-[#faf9fc]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'general' && (
        <div className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-5 max-w-3xl text-xs">
          <h2 className="text-sm font-bold text-[#17131f]">Company Profile &amp; Branding</h2>
          <div className="flex items-center gap-4 rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-4">
            <div className="h-14 w-14 rounded-xl bg-[#130a24] p-2.5 flex items-center justify-center">
              <img
                src={BRAND.assets.mark}
                alt="KORLANCE brand mark"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <p className="font-bold text-[#17131f]">Official KORLANCE Brand Asset Registry</p>
              <p className="text-[#6f6878]">
                Centralized in src/assets/brand/brandConfig.ts for future asset replacement.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Company Display Name</label>
              <input
                value={companyDisplayName}
                onChange={(e) => setCompanyDisplayName(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Contact Email</label>
              <input
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Official Tagline</label>
              <input
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Brand Theme</label>
              <select
                value={brandTheme}
                onChange={(e) => setBrandTheme(e.target.value as typeof brandTheme)}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-sm"
              >
                <option value="korlance-violet">KORLANCE Violet (#7c3aed)</option>
                <option value="slate-neutral">Enterprise Slate Neutral</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              updateSettings({ companyDisplayName, tagline, contactEmail, brandTheme })
            }
            className="rounded-lg bg-[#7c3aed] px-5 py-2 font-bold text-white hover:bg-[#671eb8]"
          >
            Save General Settings
          </button>
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-[#eae6f0] bg-white overflow-hidden">
            <div className="border-b border-[#eae6f0] px-5 py-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[#17131f]">
                Admin &amp; HR Staff Login Directory ({state.staffUsers.length} Accounts)
              </h2>
              <span className="text-[11px] font-semibold text-[#671eb8]">
                Backed by SQLite + salted scrypt password hashing
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#eae6f0] bg-[#faf9fc] text-[11px] font-bold uppercase text-[#6f6878]">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-3 py-3">Login Email ID</th>
                    <th className="px-3 py-3">Role</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Last Active</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eae6f0]">
                  {state.staffUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-[#17131f]">{u.name}</p>
                        <p className="text-[11px] text-[#6f6878]">{u.title}</p>
                      </td>
                      <td className="px-3 py-3 font-mono text-[#514a59]">{u.email}</td>
                      <td className="px-3 py-3">
                        <StatusBadge
                          label={u.role.toUpperCase()}
                          tone={u.role === 'admin' ? 'violet' : 'info'}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge
                          label={u.status}
                          tone={u.status === 'Active' ? 'success' : 'warning'}
                        />
                      </td>
                      <td className="px-3 py-3 text-[#6f6878]">
                        {formatDateTime(u.lastActiveAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTargetId(u.id);
                              setResetNewPass('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[#ded5e9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#671eb8] hover:bg-[#faf7ff]"
                          >
                            <KeyRound className="h-3 w-3" />
                            Reset Password
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void updateStaffUser(u.id, {
                                status: u.status === 'Active' ? 'Inactive' : 'Active',
                              })
                            }
                            className="rounded-md border border-[#eae6f0] px-2.5 py-1 text-[11px] font-semibold text-[#514a59] hover:bg-[#f1edf7]"
                          >
                            {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {resetTargetId && (
              <div className="border-t border-[#c4b5fd] bg-[#faf7ff] px-5 py-4 flex flex-wrap items-center gap-3 text-xs">
                <span className="font-bold text-[#17131f]">
                  Set New Password for{' '}
                  {state.staffUsers.find((u) => u.id === resetTargetId)?.email}:
                </span>
                <input
                  type="password"
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="Min 6 characters"
                  className="rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={resetNewPass.length < 6}
                  onClick={async () => {
                    await updateStaffUser(resetTargetId, { password: resetNewPass });
                    setResetTargetId(null);
                    setResetNewPass('');
                  }}
                  className="rounded-lg bg-[#7c3aed] px-3.5 py-1.5 font-bold text-white disabled:opacity-45"
                >
                  Update Password
                </button>
                <button
                  type="button"
                  onClick={() => setResetTargetId(null)}
                  className="rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 font-semibold"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!staffName.trim() || !staffEmail.trim() || staffPassword.length < 6) return;
              try {
                await createStaffUser({
                  name: staffName.trim(),
                  email: staffEmail.trim(),
                  password: staffPassword,
                  role: staffRole,
                  title: staffTitle.trim(),
                });
                setStaffName('');
                setStaffEmail('');
                setStaffPassword('');
              } catch (err) {
                pushToast({
                  title: 'Could not create staff user',
                  description: err instanceof Error ? err.message : 'Check details',
                  variant: 'error',
                });
              }
            }}
            className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-4 max-w-3xl text-xs"
          >
            <h3 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#7c3aed]" />
              Create New Admin or HR Staff Login
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block font-bold text-[#514a59] mb-1">Full Name</label>
                <input
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g. Ananya Iyer"
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-[#514a59] mb-1">Work Email ID</label>
                <input
                  required
                  type="email"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="e.g. hiring@korlance.in"
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-[#514a59] mb-1">
                  Initial Password (min 6 chars)
                </label>
                <input
                  required
                  minLength={6}
                  type="password"
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  placeholder="Enter staff password"
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold text-[#514a59] mb-1">Portal Role</label>
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as 'admin' | 'hr')}
                  className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-semibold"
                >
                  <option value="hr">HR / Recruitment Login</option>
                  <option value="admin">Super Admin Login</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-[#514a59] mb-1">Designation / Title</label>
                <input
                  value={staffTitle}
                  onChange={(e) => setStaffTitle(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
                />
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-5 py-2 font-bold text-white hover:bg-[#671eb8]"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Staff Account
            </button>
          </form>
        </div>
      )}

      {tab === 'examination' && (
        <div className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-4 max-w-2xl text-xs">
          <h2 className="text-sm font-bold text-[#17131f]">Default Examination Preferences</h2>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">
              Default Time Limit (Minutes)
            </label>
            <input
              type="number"
              value={defaultExamDuration}
              onChange={(e) => setDefaultExamDuration(Number(e.target.value))}
              className="w-40 rounded-lg border border-[#ded5e9] px-3 py-2"
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={defaultCameraRequired}
              onChange={(e) => setDefaultCameraRequired(e.target.checked)}
            />
            <span className="font-semibold">Require local camera check by default</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={defaultFullscreenRequired}
              onChange={(e) => setDefaultFullscreenRequired(e.target.checked)}
            />
            <span className="font-semibold">Enable full-screen check &amp; exit logging by default</span>
          </label>
          <div>
            <label className="block font-bold text-[#514a59] mb-1">
              Default Examination Instructions
            </label>
            <textarea
              rows={3}
              value={defaultInstructions}
              onChange={(e) => setDefaultInstructions(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] p-3"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              updateSettings({
                defaultExamDuration,
                defaultCameraRequired,
                defaultFullscreenRequired,
                defaultInstructions,
              })
            }
            className="rounded-lg bg-[#7c3aed] px-5 py-2 font-bold text-white"
          >
            Save Examination Defaults
          </button>
        </div>
      )}

      {tab === 'communication' && (
        <div className="space-y-6 max-w-4xl text-xs">
          {/* Easy Non-SMTP Options: Google Apps Script & Resend API */}
          <div className="rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#7c3aed]" />
                  Easy Mail Sending (No SMTP Passkey Needed)
                </h2>
                <p className="mt-1 text-[#514a59]">
                  Avoid Gmail 16-character App Passwords completely: use{' '}
                  <strong>Send via Gmail Web</strong> (1-click in any mail dialog), OR connect a
                  free <strong>Google Apps Script URL</strong> / <strong>Resend API Key</strong>{' '}
                  below for automatic background emails.
                </p>
              </div>
              <StatusBadge
                label={`Active Mode: ${gatewayMode.toUpperCase()}`}
                tone={gatewayMode === 'smtp' ? 'neutral' : 'success'}
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {[
                {
                  id: 'apps_script' as const,
                  title: 'Google Apps Script',
                  desc: '100% Free Gmail sending · No App Password / 2FA needed',
                },
                {
                  id: 'resend' as const,
                  title: 'Resend HTTP API',
                  desc: '1 API Key · 3,000 free transactional mails/month',
                },
                {
                  id: 'smtp' as const,
                  title: 'Standard SMTP Vault',
                  desc: 'Uses company SMTP accounts & App Passwords below',
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGatewayMode(opt.id)}
                  className={`rounded-xl border p-3.5 text-left transition-all ${
                    gatewayMode === opt.id
                      ? 'border-[#7c3aed] bg-white shadow-xs ring-2 ring-[#7c3aed]/20'
                      : 'border-[#ded5e9] bg-white/70 hover:bg-white'
                  }`}
                >
                  <p className="font-bold text-[#17131f]">{opt.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#6f6878]">{opt.desc}</p>
                </button>
              ))}
            </div>

            {gatewayMode === 'apps_script' && (
              <div className="rounded-xl border border-[#ded5e9] bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-[#17131f]">
                    2-Minute Setup (Send From Your Own Gmail With Zero App Password):
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
                      pushToast({ title: 'Apps Script code copied!', variant: 'success' });
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[#c4b5fd] bg-[#faf7ff] px-2.5 py-1 text-[11px] font-bold text-[#671eb8] hover:bg-[#f1edf7]"
                  >
                    <Copy className="h-3 w-3" />
                    Copy Script Code
                  </button>
                </div>
                <ol className="list-decimal pl-4 space-y-1 text-[11px] text-[#514a59]">
                  <li>
                    Open <strong>script.google.com</strong> (signed into your Gmail) → click{' '}
                    <strong>New project</strong> and paste the copied code.
                  </li>
                  <li>
                    Click <strong>Deploy → New deployment → Web app</strong> (Execute as:{' '}
                    <strong>Me</strong>, Who has access: <strong>Anyone</strong>).
                  </li>
                  <li>Paste the generated <code>https://script.google.com/macros/s/.../exec</code> URL below:</li>
                </ol>
                <pre className="rounded-lg bg-[#130a24] p-3 font-mono text-[10px] text-[#e9d5ff] overflow-x-auto">
                  {APPS_SCRIPT_CODE}
                </pre>
                <div>
                  <label className="block font-bold text-[#514a59] mb-1">
                    Google Apps Script Web App URL
                  </label>
                  <input
                    type="url"
                    value={appsScriptUrl}
                    onChange={(e) => setAppsScriptUrl(e.target.value)}
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 font-mono"
                  />
                </div>
              </div>
            )}

            {gatewayMode === 'resend' && (
              <div className="rounded-xl border border-[#ded5e9] bg-white p-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-bold text-[#514a59] mb-1">
                    Resend API Key {state.settings.hasResendKey ? '(Saved ✓ — leave blank to keep)' : ''}
                  </label>
                  <input
                    type="password"
                    value={resendApiKey}
                    onChange={(e) => setResendApiKey(e.target.value)}
                    placeholder="re_xxxxxxxxxxxxxxxxxxxxxxxxxx"
                    className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#514a59] mb-1">
                    From Address (resend.com verified domain or onboarding@resend.dev)
                  </label>
                  <input
                    value={resendFromEmail}
                    onChange={(e) => setResendFromEmail(e.target.value)}
                    placeholder="onboarding@resend.dev or KORLANCE <hr@korlance.in>"
                    className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="email"
                  value={gatewayTestTo}
                  onChange={(e) => setGatewayTestTo(e.target.value)}
                  placeholder="Test recipient email (optional)"
                  className="rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5"
                />
                {gatewayTestTo.includes('@') && (
                  <button
                    type="button"
                    onClick={() => void testMailGateway(gatewayTestTo.trim())}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#c4b5fd] bg-white px-3 py-1.5 font-bold text-[#671eb8] hover:bg-[#f1edf7]"
                  >
                    <Send className="h-3 w-3" />
                    Test Active Gateway
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  void saveMailGateway({
                    emailTransportMode: gatewayMode,
                    appsScriptWebhookUrl: appsScriptUrl,
                    resendApiKey: resendApiKey || undefined,
                    resendFromEmail,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white hover:bg-[#671eb8]"
              >
                Save Mail Gateway Mode
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#17131f]">
                  Multi-Sender Company Mail ID &amp; SMTP Passkey Vault (
                  {(state.smtpAccounts ?? []).length} Configured)
                </h2>
                <p className="mt-1 text-[#6f6878]">
                  Add 2–3 company Mail IDs and their App Passwords / SMTP Passkeys (encrypted with
                  AES-256-GCM in SQLite). HR can switch sender emails when dispatching Round 1
                  tests, Retests, or Round 2 interviews.
                </p>
              </div>
              <StatusBadge label="AES-256-GCM Encrypted" tone="violet" />
            </div>

            <div className="space-y-2.5">
              {(state.smtpAccounts ?? []).map((acc) => (
                <div
                  key={acc.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eae6f0] bg-[#faf9fc] px-4 py-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#17131f]">{acc.label}</span>
                      <span className="font-mono font-bold text-[#671eb8]">{acc.email}</span>
                      {acc.isDefault && <StatusBadge label="Default" tone="violet" />}
                      <StatusBadge
                        label={acc.hasPasskey ? acc.status : 'Needs Passkey'}
                        tone={acc.hasPasskey ? 'success' : 'warning'}
                      />
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#6f6878]">
                      SMTP: {acc.host}:{acc.port} ({acc.secure ? 'SSL/TLS' : 'STARTTLS'}) · Auth:{' '}
                      {acc.authUser}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void verifySmtpAccount(acc.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#c4b5fd] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#671eb8] hover:bg-[#faf7ff]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Verify SMTP
                    </button>
                    {testRecipient.includes('@') && (
                      <button
                        type="button"
                        onClick={() => void sendTestSmtpMail(acc.id, testRecipient.trim())}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#7c3aed] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#671eb8]"
                      >
                        <Send className="h-3 w-3" />
                        Test Send
                      </button>
                    )}
                    {(state.smtpAccounts ?? []).length > 1 && (
                      <button
                        type="button"
                        onClick={() => void deleteSmtpAccount(acc.id)}
                        aria-label={`Remove sender ${acc.email}`}
                        className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#eae6f0] bg-white p-3">
              <label className="font-bold text-[#514a59]">Optional Live Test Recipient:</label>
              <input
                type="email"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                placeholder="your-test-inbox@gmail.com (unlocks Test Send buttons above)"
                className="flex-1 min-w-[220px] rounded-lg border border-[#ded5e9] px-3 py-1.5"
              />
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!smtpEmail.trim()) return;
                await upsertSmtpAccount({
                  label: smtpLabel.trim() || 'KORLANCE Mail Desk',
                  email: smtpEmail.trim(),
                  host: smtpHost.trim() || 'smtp.gmail.com',
                  port: Number(smtpPort || 465),
                  secure: smtpSecure,
                  authUser: (smtpAuthUser || smtpEmail).trim(),
                  passkey: smtpPasskey.trim() || undefined,
                  isDefault: smtpDefault,
                });
                setSmtpEmail('');
                setSmtpAuthUser('');
                setSmtpPasskey('');
              }}
              className="border-t border-[#eae6f0] pt-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-[#17131f]">
                Add or Update Company Sender Mail ID + Passkey / App Password
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block font-bold text-[#514a59] mb-1">Sender Label</label>
                  <input
                    value={smtpLabel}
                    onChange={(e) => setSmtpLabel(e.target.value)}
                    placeholder="e.g. KORLANCE Admissions"
                    className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#514a59] mb-1">Company Mail ID</label>
                  <input
                    required
                    type="email"
                    value={smtpEmail}
                    onChange={(e) => {
                      setSmtpEmail(e.target.value);
                      if (!smtpAuthUser) setSmtpAuthUser(e.target.value);
                    }}
                    placeholder="e.g. talent@korlance.in"
                    className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#514a59] mb-1">
                    SMTP Passkey / App Password
                  </label>
                  <input
                    type="password"
                    value={smtpPasskey}
                    onChange={(e) => setSmtpPasskey(e.target.value)}
                    placeholder="16-char App Password / SMTP Key"
                    className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#514a59] mb-1">SMTP Host</label>
                  <input
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.gmail.com / smtp.zoho.in"
                    className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#514a59] mb-1">Port &amp; Security</label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(Number(e.target.value))}
                      className="w-24 rounded-lg border border-[#ded5e9] px-3 py-2"
                    />
                    <select
                      value={smtpSecure ? 'ssl' : 'starttls'}
                      onChange={(e) => setSmtpSecure(e.target.value === 'ssl')}
                      className="flex-1 rounded-lg border border-[#ded5e9] bg-white px-2.5 py-2"
                    >
                      <option value="ssl">SSL/TLS (465)</option>
                      <option value="starttls">STARTTLS (587)</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-[#514a59] mb-1">SMTP Auth Username</label>
                  <input
                    value={smtpAuthUser}
                    onChange={(e) => setSmtpAuthUser(e.target.value)}
                    placeholder="Usually same as Mail ID"
                    className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <label className="flex items-center gap-2 font-semibold text-[#514a59]">
                  <input
                    type="checkbox"
                    checked={smtpDefault}
                    onChange={(e) => setSmtpDefault(e.target.checked)}
                    className="accent-[#7c3aed]"
                  />
                  Set as Default Company Sender Mail ID
                </label>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#130a24] px-4 py-2 font-bold text-white hover:bg-[#271845]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Save Sender Mail &amp; Encrypt Passkey
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#17131f]">
              Notification Preferences
            </h3>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={notifyOnSubmission}
                onChange={(e) => setNotifyOnSubmission(e.target.checked)}
              />
              <span className="font-semibold">
                Show portal notification when a student submits an assessment
              </span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={notifyOnProctoringAlert}
                onChange={(e) => setNotifyOnProctoringAlert(e.target.checked)}
              />
              <span className="font-semibold">
                Highlight browser tab/fullscreen events in Monitoring Center
              </span>
            </label>
            <button
              type="button"
              onClick={() => updateSettings({ notifyOnSubmission, notifyOnProctoringAlert })}
              className="rounded-lg bg-[#7c3aed] px-5 py-2 font-bold text-white"
            >
              Save Notification Preferences
            </button>
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-4 max-w-3xl text-xs">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 font-semibold">
            Active Backend Security: Salted scrypt password hashing, 12-hour HMAC-SHA256 JWT staff
            sessions, AES-256-GCM encrypted SMTP passkey storage, and isolated candidate invite
            tokens are enforced by Express &amp; SQLite.
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-[#eae6f0] p-4 space-y-1">
              <p className="font-bold text-[#17131f]">Session Policy Display</p>
              <p className="text-[#6f6878]">
                Target timeout: {state.settings.sessionTimeoutMinutes} minutes (placeholder)
              </p>
            </div>
            <div className="rounded-lg border border-[#eae6f0] p-4 space-y-1">
              <p className="font-bold text-[#17131f]">MFA Enforcement Placeholder</p>
              <p className="text-[#6f6878]">
                Status: Planned for Backend Phase (TOTP / Email OTP)
              </p>
            </div>
          </div>
          <div>
            <h3 className="font-bold text-[#17131f] mb-2">Role Permissions Matrix</h3>
            <ul className="space-y-1.5 text-[#514a59]">
              <li>• <strong>Admin:</strong> Full campaign, assessment, monitoring, automation &amp; settings access.</li>
              <li>• <strong>HR:</strong> Assigned candidates, shortlisting, interviews &amp; email previews.</li>
              <li>• <strong>Evaluator:</strong> Assigned candidates, Round 1 reviews &amp; evaluation scorecards.</li>
              <li>• <strong>Student:</strong> Profile, application status, exams, results, interviews &amp; documents.</li>
            </ul>
          </div>
        </div>
      )}

      {tab === 'data' && (
        <div className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-4 max-w-2xl text-xs">
          <h2 className="text-sm font-bold text-[#17131f]">SQLite Database &amp; Backup Controls</h2>
          <p className="text-[#514a59]">
            All Admin/HR accounts, SMTP settings, 19 course templates, student attempts, retests,
            interviews, and scorecards are stored in SQLite (<span className="font-mono">server/data/korlance.db</span>).
          </p>
          {state.settings.ephemeralRenderStorage && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-amber-950 space-y-1">
              <p className="font-bold">Render Free Plan Ephemeral Disk Notice</p>
              <p className="leading-relaxed">
                This deployment is running on a Render Free container without a persistent disk.
                When Render sleeps after inactivity or redeploys, local SQLite resets. Export a JSON
                backup below before ending a session (or switch Render to <code>starter</code> +
                Persistent Disk in <code>render.yaml</code> for automatic 24/7 cloud storage).
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={exportFullJson}
              className="inline-flex items-center gap-2 rounded-lg border border-[#ded5e9] bg-white px-4 py-2 font-bold text-[#17131f] hover:bg-[#f1edf7]"
            >
              <Download className="h-4 w-4 text-[#7c3aed]" />
              Export Backup Snapshot (.json)
            </button>
            <label className="cursor-pointer inline-flex items-center gap-2 rounded-lg border border-[#c4b5fd] bg-[#faf7ff] px-4 py-2 font-bold text-[#671eb8] hover:bg-[#f1edf7]">
              <Upload className="h-4 w-4" />
              Restore Backup (.json)
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleRestoreSnapshot(e)}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => setConfirmPurgeOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700"
            >
              <RefreshCw className="h-4 w-4" />
              Purge All Old / Test Students ({state.students.length})
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmPurgeOpen}
        onCancel={() => setConfirmPurgeOpen(false)}
        onConfirm={() => {
          void purgeAllStudents();
          setConfirmPurgeOpen(false);
        }}
        title="Purge All Student & Test Records?"
        message="This permanently removes all students, candidates, attempts, results, retests, interviews, and email logs while preserving Admin/HR logins, SMTP credentials, Courses, and Assessments."
        confirmLabel="Purge Student Data"
        destructive
      />
    </div>
  );
};
