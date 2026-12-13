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

export const CONFIG = {
  port: Number(process.env.PORT || 4000),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  dbPath: process.env.DB_PATH
    ? path.resolve(PROJECT_ROOT, process.env.DB_PATH)
    : path.join(SERVER_ROOT, 'data', 'korlance.db'),
  jwtSecret:
    process.env.JWT_SECRET || 'korlance_dev_jwt_secret_change_in_production_2026',
  smtpEncryptionKey:
    process.env.SMTP_ENCRYPTION_KEY || 'korlance_dev_smtp_aes_key_change_in_prod_2026',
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
};
