import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(__dirname, '..');
export const PROJECT_ROOT = path.resolve(SERVER_ROOT, '..');

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(SERVER_ROOT, '.env'));

const resolvedDbPath = process.env.DB_PATH
  ? path.resolve(PROJECT_ROOT, process.env.DB_PATH)
  : path.join(SERVER_ROOT, 'data', 'korlance.db');

function loadOrGenerateInstanceSecrets(dbFilePath: string): {
  jwtSecret: string;
  smtpEncryptionKey: string;
} {
  const envJwt = process.env.JWT_SECRET?.trim() || '';
  const envSmtpKey = process.env.SMTP_ENCRYPTION_KEY?.trim() || '';
  const isWeak = (v: string) =>
    !v || v.length < 24 || v.startsWith('korlance_dev_') || v.includes('change_in_prod');

  if (!isWeak(envJwt) && !isWeak(envSmtpKey)) {
    return { jwtSecret: envJwt, smtpEncryptionKey: envSmtpKey };
  }

  const secretStorePath = path.join(path.dirname(dbFilePath), '.korlance_secrets.json');
  fs.mkdirSync(path.dirname(secretStorePath), { recursive: true });
  let stored: { jwtSecret?: string; smtpEncryptionKey?: string } = {};
  try {
    if (fs.existsSync(secretStorePath)) {
      stored = JSON.parse(fs.readFileSync(secretStorePath, 'utf8')) as typeof stored;
    }
  } catch {
    stored = {};
  }

  let updated = false;
  if (!stored.jwtSecret || stored.jwtSecret.length < 32) {
    stored.jwtSecret = crypto.randomBytes(32).toString('hex');
    updated = true;
  }
  if (!stored.smtpEncryptionKey || stored.smtpEncryptionKey.length < 32) {
    stored.smtpEncryptionKey = crypto.randomBytes(32).toString('hex');
    updated = true;
  }
  if (updated) {
    try {
      fs.writeFileSync(secretStorePath, JSON.stringify(stored), { mode: 0o600 });
    } catch {
      // Fall back to in-memory random secrets if filesystem write fails
    }
  }

  if (process.env.NODE_ENV === 'production' && (isWeak(envJwt) || isWeak(envSmtpKey))) {
    console.warn(
      '[KORLANCE SECURITY] JWT_SECRET / SMTP_ENCRYPTION_KEY missing or weak in env; using generated CSPRNG instance keys.'
    );
  }

  return {
    jwtSecret: !isWeak(envJwt) ? envJwt : stored.jwtSecret,
    smtpEncryptionKey: !isWeak(envSmtpKey) ? envSmtpKey : stored.smtpEncryptionKey,
  };
}

const runtimeSecrets = loadOrGenerateInstanceSecrets(resolvedDbPath);

export const CONFIG = {
  port: Number(process.env.PORT || 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  renderExternalUrl: process.env.RENDER_EXTERNAL_URL || '',
  dbPath: resolvedDbPath,
  jwtSecret: runtimeSecrets.jwtSecret,
  smtpEncryptionKey: runtimeSecrets.smtpEncryptionKey,
  seedAdmin: {
    name: process.env.ADMIN_SEED_NAME || 'Kavitha Rao',
    email: process.env.ADMIN_SEED_EMAIL || 'admin@korlance.in',
    password: process.env.ADMIN_SEED_PASSWORD || 'Korlance@Admin2026',
  },
  seedHr: {
    name: process.env.HR_SEED_NAME || 'Siddharth Menon',
    email: process.env.HR_SEED_EMAIL || 'hr@korlance.in',
    password: process.env.HR_SEED_PASSWORD || 'Korlance@Hr2026',
  },
  envSmtp: {
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: (process.env.SMTP_SECURE || 'true') === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    fromName: process.env.SMTP_FROM_NAME || 'KORLANCE Assessment Team',
  },
  judge0ApiUrl: process.env.JUDGE0_API_URL || '',
  inviteTokenTtlDays: Number(process.env.INVITE_TOKEN_TTL_DAYS || 14),
};

export function getAllowedOrigins(): Set<string> {
  const list = [
    CONFIG.clientOrigin,
    CONFIG.renderExternalUrl,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    `http://localhost:${CONFIG.port}`,
    `http://127.0.0.1:${CONFIG.port}`,
  ]
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return new Set(list);
}
