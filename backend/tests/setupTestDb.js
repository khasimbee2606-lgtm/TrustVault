import { execSync } from 'node:child_process';
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..');

dotenv.config({ path: path.join(backendRoot, '.env') });

process.env.NODE_ENV = 'test';
process.env.UPLOAD_DIR = './storage/uploads_test';

const baseUrl = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/trustvault?schema=public';
const testUrl = baseUrl.replace(/\/([^/?]+)(\?|$)/, '/trustvault_test$2');
const adminUrl = baseUrl.replace(/\/([^/?]+)(\?|$)/, '/postgres$2');

process.env.DATABASE_URL = testUrl;

const adminClient = new PrismaClient({ datasources: { db: { url: adminUrl } } });
try {
  const existing = await adminClient.$queryRawUnsafe(
    `SELECT 1 FROM pg_database WHERE datname = 'trustvault_test'`
  );
  if (existing.length === 0) {
    await adminClient.$executeRawUnsafe(`CREATE DATABASE trustvault_test`);
  }
} finally {
  await adminClient.$disconnect();
}

execSync('npx prisma migrate deploy', {
  cwd: backendRoot,
  env: { ...process.env, DATABASE_URL: testUrl },
  stdio: 'pipe',
});
