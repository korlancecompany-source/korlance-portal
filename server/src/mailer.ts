import nodemailer from 'nodemailer';
import { CONFIG } from './config.js';
import { db } from './db.js';
import { decryptSecret } from './security.js';

interface SmtpRow {
  id: string;
  label: string;
  email: string;
  host: string;
  port: number;
  secure: number;
  auth_user: string;
  encrypted_passkey: string;
  is_default: number;
}

export interface SendMailInput {
  senderEmail?: string;
  to: string;
  subject: string;
  text: string;
}

export interface SendMailOutcome {
  dispatched: boolean;
  statusLabel: string;
  senderUsed: string;
  messageId?: string;
  error?: string;
}

function resolveSmtpTransportConfig(requestedSender?: string): {
  senderEmail: string;
  label: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
} | null {
  const cleanSender = requestedSender?.trim().toLowerCase();
  const accounts = db
    .prepare('SELECT * FROM smtp_accounts ORDER BY is_default DESC, created_at ASC')
    .all() as unknown as SmtpRow[];

  const exact = cleanSender
    ? accounts.find((a) => a.email.toLowerCase() === cleanSender)
    : undefined;
  const fallbackWithKey = !cleanSender
    ? accounts.find((a) => Boolean(a.encrypted_passkey)) ?? accounts[0]
    : undefined;
  const picked = exact ?? fallbackWithKey;

  if (picked) {
    const decrypted = decryptSecret(picked.encrypted_passkey);
    const envPassMatch =
      !decrypted &&
      CONFIG.envSmtp.user &&
      CONFIG.envSmtp.pass &&
      picked.email.toLowerCase() === CONFIG.envSmtp.user.toLowerCase()
        ? CONFIG.envSmtp.pass
        : '';

    return {
      senderEmail: requestedSender?.trim() || picked.email,
      label: picked.label || 'KORLANCE Assessment Team',
      host: picked.host || CONFIG.envSmtp.host,
      port: Number(picked.port || CONFIG.envSmtp.port),
      secure: Boolean(picked.secure),
      user: picked.auth_user || picked.email,
      pass: decrypted || envPassMatch,
    };
  }

  if (CONFIG.envSmtp.user && CONFIG.envSmtp.pass) {
    return {
      senderEmail: requestedSender?.trim() || CONFIG.envSmtp.user,
      label: CONFIG.envSmtp.fromName,
      host: CONFIG.envSmtp.host,
      port: CONFIG.envSmtp.port,
      secure: CONFIG.envSmtp.secure,
      user: CONFIG.envSmtp.user,
      pass: CONFIG.envSmtp.pass,
    };
  }

  return null;
}

function getGatewaySettings(): {
  mode: 'smtp' | 'apps_script' | 'resend';
  appsScriptUrl: string;
  resendApiKey: string;
  resendFromEmail: string;
} {
  const row = db.prepare('SELECT data_json FROM platform_settings WHERE id = 1').get() as
    | { data_json: string }
    | undefined;
  if (!row) {
    return { mode: 'smtp', appsScriptUrl: '', resendApiKey: '', resendFromEmail: '' };
  }
  try {
    const parsed = JSON.parse(row.data_json) as Record<string, unknown>;
    const mode =
      parsed.emailTransportMode === 'apps_script' || parsed.emailTransportMode === 'resend'
        ? parsed.emailTransportMode
        : 'smtp';
    const appsScriptUrl =
      typeof parsed.appsScriptWebhookUrl === 'string' ? parsed.appsScriptWebhookUrl.trim() : '';
    const encryptedResend =
      typeof parsed.encryptedResendApiKey === 'string' ? parsed.encryptedResendApiKey : '';
    const resendApiKey = encryptedResend ? decryptSecret(encryptedResend) : '';
    const resendFromEmail =
      typeof parsed.resendFromEmail === 'string' && parsed.resendFromEmail.trim()
        ? parsed.resendFromEmail.trim()
        : 'KORLANCE <onboarding@resend.dev>';
    return { mode, appsScriptUrl, resendApiKey, resendFromEmail };
  } catch {
    return { mode: 'smtp', appsScriptUrl: '', resendApiKey: '', resendFromEmail: '' };
  }
}

export async function dispatchCompanyMail(input: SendMailInput): Promise<SendMailOutcome> {
  const gw = getGatewaySettings();

  // Option 1: Free Personal Gmail via Google Apps Script Web App URL (ZERO SMTP App Password)
  if (gw.mode === 'apps_script' && gw.appsScriptUrl) {
    try {
      const resp = await fetch(gw.appsScriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: input.to,
          subject: input.subject,
          text: input.text,
          senderEmail: input.senderEmail || 'Gmail Apps Script',
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (resp.ok) {
        return {
          dispatched: true,
          senderUsed: input.senderEmail || 'Gmail (Apps Script)',
          statusLabel: 'SENT VIA APPS SCRIPT (GMAIL)',
        };
      }
      const errBody = await resp.text().catch(() => resp.statusText);
      return {
        dispatched: false,
        senderUsed: input.senderEmail || 'Gmail (Apps Script)',
        statusLabel: 'APPS SCRIPT SEND FAILED',
        error: `Apps Script HTTP ${resp.status}: ${errBody.slice(0, 140)}`,
      };
    } catch (err) {
      return {
        dispatched: false,
        senderUsed: input.senderEmail || 'Gmail (Apps Script)',
        statusLabel: 'APPS SCRIPT SEND FAILED',
        error: err instanceof Error ? err.message : 'Unable to reach Apps Script Web App URL',
      };
    }
  }

  // Option 2: Resend HTTP API (1 API key, no SMTP/2FA needed)
  if (gw.mode === 'resend' && gw.resendApiKey) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gw.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: gw.resendFromEmail || 'KORLANCE <onboarding@resend.dev>',
          to: [input.to],
          reply_to: input.senderEmail || undefined,
          subject: input.subject,
          text: input.text,
        }),
        signal: AbortSignal.timeout(12000),
      });
      const json = (await resp.json().catch(() => ({}))) as { id?: string; message?: string };
      if (resp.ok) {
        return {
          dispatched: true,
          senderUsed: gw.resendFromEmail,
          statusLabel: `SENT VIA RESEND (${gw.resendFromEmail})`,
          messageId: json.id,
        };
      }
      return {
        dispatched: false,
        senderUsed: gw.resendFromEmail,
        statusLabel: 'RESEND SEND FAILED',
        error: json.message || `Resend HTTP ${resp.status}`,
      };
    } catch (err) {
      return {
        dispatched: false,
        senderUsed: gw.resendFromEmail,
        statusLabel: 'RESEND SEND FAILED',
        error: err instanceof Error ? err.message : 'Resend API request failed',
      };
    }
  }

  // Option 3: Multi-Sender SMTP (Nodemailer)
  const cfg = resolveSmtpTransportConfig(input.senderEmail);
  if (!cfg || !cfg.pass) {
    return {
      dispatched: false,
      senderUsed: cfg?.senderEmail || input.senderEmail || 'hr@korlance.in',
      statusLabel: 'SAVED DRAFT (USE GMAIL WEB OR GATEWAY TO SEND)',
      error:
        'No SMTP passkey set. Click "Send via Gmail Web" (zero setup) or configure Google Apps Script / Resend API in Settings -> Communication.',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
      connectionTimeout: 10000,
    });

    const fromHeader = `"${cfg.label}" <${cfg.senderEmail}>`;
    const info = await transporter.sendMail({
      from: fromHeader,
      replyTo: cfg.senderEmail,
      to: input.to,
      subject: input.subject,
      text: input.text,
    });

    return {
      dispatched: true,
      senderUsed: cfg.senderEmail,
      statusLabel: `SENT VIA SMTP (${cfg.senderEmail})`,
      messageId: info.messageId,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'SMTP delivery failed';
    return {
      dispatched: false,
      senderUsed: cfg.senderEmail,
      statusLabel: 'SMTP SEND FAILED',
      error: message,
    };
  }
}

export async function verifySmtpConnection(accountId: string): Promise<{
  ok: boolean;
  message: string;
}> {
  const row = db
    .prepare('SELECT * FROM smtp_accounts WHERE id = ?')
    .get(accountId) as unknown as SmtpRow | undefined;
  if (!row) return { ok: false, message: 'SMTP account not found.' };

  const pass = decryptSecret(row.encrypted_passkey);
  if (!pass) {
    return {
      ok: false,
      message: 'No App Password / Passkey saved for this sender ID yet.',
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: row.host,
      port: Number(row.port),
      secure: Boolean(row.secure),
      auth: { user: row.auth_user || row.email, pass },
      connectionTimeout: 10000,
    });
    await transporter.verify();
    const now = new Date().toISOString();
    db.prepare(
      'UPDATE smtp_accounts SET status = ?, last_verified_at = ? WHERE id = ?'
    ).run('Verified', now, accountId);
    return { ok: true, message: `Verified SMTP connection for ${row.email}.` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Verification failed';
    db.prepare('UPDATE smtp_accounts SET status = ? WHERE id = ?').run('Auth Error', accountId);
    return { ok: false, message: msg };
  }
}
