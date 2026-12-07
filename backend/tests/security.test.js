import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';

import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { env } from '../src/config/env.js';
import { verifyAuditChain } from '../src/services/auditService.js';

const app = createApp();

async function resetDatabase() {
  // Temporarily disable append-only trigger only for test fixture reset
  await prisma.$executeRawUnsafe('ALTER TABLE "AuditLog" DISABLE TRIGGER audit_log_append_only_trigger');
  await prisma.auditLog.deleteMany({});
  await prisma.$executeRawUnsafe('ALTER TABLE "AuditLog" ENABLE TRIGGER audit_log_append_only_trigger');
  await prisma.$executeRawUnsafe('ALTER SEQUENCE "AuditLog_sequence_seq" RESTART WITH 1');

  await prisma.documentPermission.deleteMany({});
  await prisma.document.deleteMany({});
  await prisma.session.deleteMany({});
  await prisma.user.deleteMany({});

  // Clean uploaded test files
  const entries = await fs.readdir(env.UPLOAD_DIR).catch(() => []);
  await Promise.all(
    entries
      .filter((name) => name !== '.gitkeep')
      .map((name) => fs.unlink(path.join(env.UPLOAD_DIR, name)).catch(() => {}))
  );
}

async function registerAgent(name, email, password = 'Password123') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({ name, email, password });
  expect(res.status).toBe(201);
  return { agent, user: res.body.user };
}

async function uploadSampleDocument(agent, filename = 'confidential.txt', content = 'Top Secret Vault Data') {
  const res = await agent
    .post('/api/documents/upload')
    .attach('file', Buffer.from(content, 'utf8'), {
      filename,
      contentType: 'text/plain',
    });
  expect(res.status).toBe(201);
  return res.body.document;
}

describe('TrustVault Critical Backend Security Suite (G1 - G5)', () => {
  beforeAll(async () => {
    await prisma.$connect();
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await resetDatabase();
    await prisma.$disconnect();
  });

  it('1. User A cannot access User B private document (metadata, preview, download)', async () => {
    const alice = await registerAgent('Alice Owner', 'alice@trustvault.test');
    const bob = await registerAgent('Bob Attacker', 'bob@trustvault.test');

    const doc = await uploadSampleDocument(alice.agent, 'alice-secret.txt', 'Alice Private Payload');

    const metaRes = await bob.agent.get(`/api/documents/${doc.id}`);
    expect(metaRes.status).toBe(403);

    const previewRes = await bob.agent.get(`/api/documents/${doc.id}/preview`);
    expect(previewRes.status).toBe(403);

    const downloadRes = await bob.agent.get(`/api/documents/${doc.id}/download`);
    expect(downloadRes.status).toBe(403);
  });

  it('2. Changing document IDs does not bypass authorization', async () => {
    const alice = await registerAgent('Alice', 'alice2@trustvault.test');
    const bob = await registerAgent('Bob', 'bob2@trustvault.test');

    const aliceDoc = await uploadSampleDocument(alice.agent, 'alice-only.txt', 'Secret A');
    const bobDoc = await uploadSampleDocument(bob.agent, 'bob-only.txt', 'Secret B');

    // Bob accesses his own doc, then tries swapping ID to Alice's doc or forged UUID
    const ownRes = await bob.agent.get(`/api/documents/${bobDoc.id}/download`);
    expect(ownRes.status).toBe(200);

    const swappedRes = await bob.agent.get(`/api/documents/${aliceDoc.id}/download`);
    expect(swappedRes.status).toBe(403);

    const forgedRes = await bob.agent.get('/api/documents/00000000-0000-0000-0000-000000000000/download');
    expect(forgedRes.status).toBe(404);
  });

  it('3. VIEW permission allows preview but strictly forbids downloading', async () => {
    const alice = await registerAgent('Alice', 'alice3@trustvault.test');
    const bob = await registerAgent('Bob', 'bob3@trustvault.test');

    const doc = await uploadSampleDocument(alice.agent, 'view-only.txt', 'View Only Content');

    const shareRes = await alice.agent
      .post(`/api/documents/${doc.id}/share`)
      .send({ userId: bob.user.id, permission: 'VIEW' });
    expect(shareRes.status).toBe(201);

    const previewRes = await bob.agent.get(`/api/documents/${doc.id}/preview`);
    expect(previewRes.status).toBe(200);
    expect(previewRes.text).toBe('View Only Content');
    expect(previewRes.headers['content-disposition']).toContain('inline');

    const downloadRes = await bob.agent.get(`/api/documents/${doc.id}/download`);
    expect(downloadRes.status).toBe(403);
  });

  it('4. DOWNLOAD permission allows both previewing and downloading', async () => {
    const alice = await registerAgent('Alice', 'alice4@trustvault.test');
    const bob = await registerAgent('Bob', 'bob4@trustvault.test');

    const doc = await uploadSampleDocument(alice.agent, 'downloadable.txt', 'Downloadable Content');

    const shareRes = await alice.agent
      .post(`/api/documents/${doc.id}/share`)
      .send({ userId: bob.user.id, permission: 'DOWNLOAD' });
    expect(shareRes.status).toBe(201);

    const previewRes = await bob.agent.get(`/api/documents/${doc.id}/preview`);
    expect(previewRes.status).toBe(200);

    const downloadRes = await bob.agent.get(`/api/documents/${doc.id}/download`);
    expect(downloadRes.status).toBe(200);
    expect(downloadRes.text).toBe('Downloadable Content');
    expect(downloadRes.headers['content-disposition']).toContain('attachment');
  });

  it('5. Revoked users immediately lose access', async () => {
    const alice = await registerAgent('Alice', 'alice5@trustvault.test');
    const bob = await registerAgent('Bob', 'bob5@trustvault.test');

    const doc = await uploadSampleDocument(alice.agent, 'revoked.txt', 'Sensitive Report');

    await alice.agent
      .post(`/api/documents/${doc.id}/share`)
      .send({ userId: bob.user.id, permission: 'DOWNLOAD' })
      .expect(201);

    // Bob has access before revocation
    await bob.agent.get(`/api/documents/${doc.id}/download`).expect(200);

    // Alice revokes Bob's access
    await alice.agent.delete(`/api/documents/${doc.id}/share/${bob.user.id}`).expect(200);

    // Bob immediately loses access across all endpoints
    await bob.agent.get(`/api/documents/${doc.id}`).expect(403);
    await bob.agent.get(`/api/documents/${doc.id}/preview`).expect(403);
    await bob.agent.get(`/api/documents/${doc.id}/download`).expect(403);
  });

  it('6. Non-owners cannot share or revoke documents', async () => {
    const alice = await registerAgent('Alice', 'alice6@trustvault.test');
    const bob = await registerAgent('Bob', 'bob6@trustvault.test');
    const charlie = await registerAgent('Charlie', 'charlie6@trustvault.test');

    const doc = await uploadSampleDocument(alice.agent, 'owned-by-alice.txt', 'Protected');

    // Give Bob DOWNLOAD permission — still not owner!
    await alice.agent
      .post(`/api/documents/${doc.id}/share`)
      .send({ userId: bob.user.id, permission: 'DOWNLOAD' })
      .expect(201);

    const bobShareAttempt = await bob.agent
      .post(`/api/documents/${doc.id}/share`)
      .send({ userId: charlie.user.id, permission: 'VIEW' });
    expect(bobShareAttempt.status).toBe(403);

    const bobListPerms = await bob.agent.get(`/api/documents/${doc.id}/permissions`);
    expect(bobListPerms.status).toBe(403);

    const bobRevokeAttempt = await bob.agent.delete(`/api/documents/${doc.id}/share/${bob.user.id}`);
    expect(bobRevokeAttempt.status).toBe(403);
  });

  it('7. Non-owners cannot delete or rename documents', async () => {
    const alice = await registerAgent('Alice', 'alice7@trustvault.test');
    const bob = await registerAgent('Bob', 'bob7@trustvault.test');

    const doc = await uploadSampleDocument(alice.agent, 'immutable-to-bob.txt', 'Important');

    await alice.agent
      .post(`/api/documents/${doc.id}/share`)
      .send({ userId: bob.user.id, permission: 'DOWNLOAD' })
      .expect(201);

    const renameRes = await bob.agent
      .patch(`/api/documents/${doc.id}`)
      .send({ name: 'hijacked.txt' });
    expect(renameRes.status).toBe(403);

    const softDeleteRes = await bob.agent.delete(`/api/documents/${doc.id}`);
    expect(softDeleteRes.status).toBe(403);

    const permDeleteRes = await bob.agent.delete(`/api/documents/${doc.id}?permanent=true`);
    expect(permDeleteRes.status).toBe(403);

    // Owner still has full access to untouched document
    const ownerCheck = await alice.agent.get(`/api/documents/${doc.id}`);
    expect(ownerCheck.status).toBe(200);
    expect(ownerCheck.body.document.name).toBe('immutable-to-bob.txt');
  });

  it('8. Old links and previously active URLs cannot bypass revoked permissions', async () => {
    const alice = await registerAgent('Alice', 'alice8@trustvault.test');
    const bob = await registerAgent('Bob', 'bob8@trustvault.test');

    const doc = await uploadSampleDocument(alice.agent, 'link-test.txt', 'Link Secret');

    await alice.agent
      .post(`/api/documents/${doc.id}/share`)
      .send({ userId: bob.user.id, permission: 'DOWNLOAD' })
      .expect(201);

    const savedPreviewUrl = `/api/documents/${doc.id}/preview?cacheBust=123`;
    const savedDownloadUrl = `/api/documents/${doc.id}/download?token=legacy-bookmark`;

    await bob.agent.get(savedPreviewUrl).expect(200);
    await bob.agent.get(savedDownloadUrl).expect(200);

    // Revoke permission
    await alice.agent.delete(`/api/documents/${doc.id}/share/${bob.user.id}`).expect(200);

    // Previously valid URLs fail immediately
    await bob.agent.get(savedPreviewUrl).expect(403);
    await bob.agent.get(savedDownloadUrl).expect(403);
  });

  it('9. Audit records cannot be edited or deleted via APIs or standard SQL mutations', async () => {
    const alice = await registerAgent('Alice', 'alice9@trustvault.test');
    await uploadSampleDocument(alice.agent, 'audited.txt', 'Audit Data');

    const logsRes = await alice.agent.get('/api/audit-logs');
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.logs.length).toBeGreaterThanOrEqual(2);
    const firstLogId = logsRes.body.logs[0].id;

    // API mutation attempts must fail with 403
    await alice.agent.put(`/api/audit-logs/${firstLogId}`).send({ action: 'USER_LOGIN' }).expect(403);
    await alice.agent.patch(`/api/audit-logs/${firstLogId}`).send({ action: 'USER_LOGIN' }).expect(403);
    await alice.agent.delete(`/api/audit-logs/${firstLogId}`).expect(403);
    await alice.agent.post('/api/audit-logs').send({ action: 'FAKE' }).expect(403);

    // Database-level trigger must also block UPDATE and DELETE
    await expect(
      prisma.$executeRawUnsafe(`UPDATE "AuditLog" SET action = 'USER_LOGIN' WHERE id = '${firstLogId}'`)
    ).rejects.toThrow();

    await expect(
      prisma.$executeRawUnsafe(`DELETE FROM "AuditLog" WHERE id = '${firstLogId}'`)
    ).rejects.toThrow();
  });

  it('10. Audit SHA-256 hash verification detects tampering and stays valid across permanent deletes & idempotent retries', async () => {
    const alice = await registerAgent('Alice', 'alice10@trustvault.test');
    const doc = await uploadSampleDocument(alice.agent, 'chain-doc.txt', 'Chain Integrity');

    // Idempotency retry check: two download requests with same key record exactly ONE audit entry
    const idemKey = 'retry-download-key-001';
    await alice.agent.get(`/api/documents/${doc.id}/download`).set('X-Idempotency-Key', idemKey).expect(200);
    await alice.agent.get(`/api/documents/${doc.id}/download`).set('X-Idempotency-Key', idemKey).expect(200);

    const downloadCount = await prisma.auditLog.count({
      where: { action: 'DOCUMENT_DOWNLOAD', documentIdSnapshot: doc.id },
    });
    expect(downloadCount).toBe(1);

    // Permanent delete must succeed AND keep historical hash chain valid
    await alice.agent.delete(`/api/documents/${doc.id}?permanent=true`).expect(200);

    const cleanVerify = await alice.agent.get('/api/audit-logs/verify');
    expect(cleanVerify.status).toBe(200);
    expect(cleanVerify.body.valid).toBe(true);
    expect(cleanVerify.body.tamperedCount).toBe(0);

    // Simulate rogue DB-level tampering by disabling trigger, mutating an entry, and re-enabling trigger
    const targetLog = await prisma.auditLog.findFirst({ orderBy: { sequence: 'asc' } });
    await prisma.$executeRawUnsafe('ALTER TABLE "AuditLog" DISABLE TRIGGER audit_log_append_only_trigger');
    await prisma.$executeRawUnsafe(
      `UPDATE "AuditLog" SET "actorSnapshot" = 'forged-attacker@evil.test' WHERE id = '${targetLog.id}'`
    );
    await prisma.$executeRawUnsafe('ALTER TABLE "AuditLog" ENABLE TRIGGER audit_log_append_only_trigger');

    const tamperedVerify = await alice.agent.get('/api/audit-logs/verify');
    expect(tamperedVerify.status).toBe(200);
    expect(tamperedVerify.body.valid).toBe(false);
    expect(tamperedVerify.body.tamperedCount).toBeGreaterThanOrEqual(1);
    expect(tamperedVerify.body.tamperedEntryIds).toContain(targetLog.id);

    const serviceCheck = await verifyAuditChain(prisma);
    expect(serviceCheck.valid).toBe(false);
    expect(serviceCheck.brokenAtSequence).toBe(targetLog.sequence);
  });
});
