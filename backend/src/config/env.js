import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT || 4000),
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  DATABASE_URL: process.env.DATABASE_URL,
  SESSION_SECRET: process.env.SESSION_SECRET || 'dev-trustvault-fallback-secret-change-me',
  SESSION_TTL_HOURS: Number(process.env.SESSION_TTL_HOURS || 24),
  MAX_FILE_SIZE_BYTES: Number(process.env.MAX_FILE_SIZE_MB || 100) * 1024 * 1024,
  UPLOAD_DIR: path.resolve(backendRoot, process.env.UPLOAD_DIR || './storage/uploads'),
  INVITE_TTL_DAYS: Number(process.env.INVITE_TTL_DAYS || 7),
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: Number(process.env.SMTP_PORT || 587),
  SMTP_SECURE: process.env.SMTP_SECURE === 'true',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || 'TrustVault <no-reply@trustvault.local>',
};

if (!env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required.');
}
