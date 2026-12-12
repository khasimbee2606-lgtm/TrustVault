import fs from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { beforeAll, afterAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';

import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { env } from '../src/config/env.js';
import { verifyAuditChain } from '../src/services/auditService.js';
import { seedDevAccounts } from '../src/services/seedDevAccounts.js';
import { setMailTransportForTest } from '../src/services/emailService.js';

const app = createApp();

async function resetDatabase() {
  // Temporarily disable append-only trigger only for test fixture reset
  await prisma.$executeRawUnsafe('ALTER TABLE "AuditLog" DISABLE TRIGGER audit_log_append_only_trigger');
  await prisma.auditLog.deleteMany({});
  await prisma.$executeRawUnsafe('ALTER TABLE "AuditLog" ENABLE TRIGGER audit_log_append_only_trigger');
  await prisma.$executeRawUnsafe('ALTER SEQUENCE "AuditLog_sequence_seq" RESTART WITH 1');

  await prisma.pendingInvitation.deleteMany({});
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

  it('11. Supports uploading PDF, Image (PNG/WEBP), and Video (MP4/WEBM/MOV) with strict authorization', async () => {
    const owner = await registerAgent('Media Owner', 'media-owner@trustvault.test');
    const stranger = await registerAgent('Stranger', 'stranger@trustvault.test');

    const pdfRes = await owner.agent
      .post('/api/documents/upload')
      .attach('file', Buffer.from('%PDF-1.4\n%sample', 'utf8'), {
        filename: 'report.pdf',
        contentType: 'application/pdf',
      });
    expect(pdfRes.status).toBe(201);
    expect(pdfRes.body.document.mimeType).toBe('application/pdf');

    const imgRes = await owner.agent
      .post('/api/documents/upload')
      .attach('file', Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), {
        filename: 'diagram.png',
        contentType: 'image/png',
      });
    expect(imgRes.status).toBe(201);
    expect(imgRes.body.document.mimeType).toBe('image/png');

    const videoRes = await owner.agent
      .post('/api/documents/upload')
      .attach('file', Buffer.from('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'utf8'), {
        filename: 'demo.mp4',
        contentType: 'video/mp4',
      });
    expect(videoRes.status).toBe(201);
    expect(videoRes.body.document.mimeType).toBe('video/mp4');

    // Unauthorized user cannot access thumbnails, streams, or files directly
    await stranger.agent.get(`/api/documents/${imgRes.body.document.id}/preview?thumbnail=1`).expect(403);
    await stranger.agent.get(`/api/documents/${videoRes.body.document.id}/preview`).set('Range', 'bytes=0-9').expect(403);
    await stranger.agent.get(`/api/documents/${pdfRes.body.document.id}/download`).expect(403);
  });

  it('12. Supports HTTP Range streaming for video playback while enforcing VIEW vs DOWNLOAD and immediate revocation', async () => {
    const owner = await registerAgent('Owner', 'range-owner@trustvault.test');
    const viewer = await registerAgent('Viewer', 'range-viewer@trustvault.test');

    const videoPayload = '0123456789abcdefghijklmnopqrstuvwxyz';
    const uploadRes = await owner.agent
      .post('/api/documents/upload')
      .attach('file', Buffer.from(videoPayload, 'utf8'), {
        filename: 'clip.mp4',
        contentType: 'video/mp4',
      });
    expect(uploadRes.status).toBe(201);
    const videoId = uploadRes.body.document.id;

    // Share video with VIEW permission
    await owner.agent
      .post(`/api/documents/${videoId}/share`)
      .send({ userId: viewer.user.id, permission: 'VIEW' })
      .expect(201);

    // VIEW user can stream video via HTTP Range requests (206 Partial Content)
    const rangeRes = await viewer.agent
      .get(`/api/documents/${videoId}/preview`)
      .set('Range', 'bytes=0-9');
    expect(rangeRes.status).toBe(206);
    expect(rangeRes.headers['accept-ranges']).toBe('bytes');
    expect(rangeRes.headers['content-range']).toBe(`bytes 0-9/${videoPayload.length}`);
    expect(Buffer.from(rangeRes.body).toString('utf8')).toBe('0123456789');

    // VIEW user cannot download original video
    await viewer.agent.get(`/api/documents/${videoId}/download`).expect(403);

    // Owner revokes access; subsequent Range chunk requests immediately fail with 403
    await owner.agent.delete(`/api/documents/${videoId}/share/${viewer.user.id}`).expect(200);
    await viewer.agent
      .get(`/api/documents/${videoId}/preview`)
      .set('Range', 'bytes=10-19')
      .expect(403);
  });

  it('13. Enforces duplicate share prevention and owner-only permission updates', async () => {
    const owner = await registerAgent('Owner', 'dup-owner@trustvault.test');
    const recipient = await registerAgent('Recipient', 'dup-user@trustvault.test');

    const doc = await uploadSampleDocument(owner.agent, 'contract.pdf', '%PDF-1.4');

    // Initial share
    await owner.agent
      .post(`/api/documents/${doc.id}/share`)
      .send({ userId: recipient.user.id, permission: 'VIEW' })
      .expect(201);

    // Duplicate share must be rejected with 409 Conflict
    const dupRes = await owner.agent
      .post(`/api/documents/${doc.id}/share`)
      .send({ userId: recipient.user.id, permission: 'VIEW' });
    expect(dupRes.status).toBe(409);

    // Non-owner cannot update permission
    await recipient.agent
      .patch(`/api/documents/${doc.id}/share/${recipient.user.id}`)
      .send({ permission: 'DOWNLOAD' })
      .expect(403);

    // Owner updates VIEW -> DOWNLOAD
    const updateRes = await owner.agent
      .patch(`/api/documents/${doc.id}/share/${recipient.user.id}`)
      .send({ permission: 'DOWNLOAD' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.permission.permission).toBe('DOWNLOAD');

    // Recipient can now download
    await recipient.agent.get(`/api/documents/${doc.id}/download`).expect(200);
  });

  it('14. Development demo accounts seed cleanly in dev/test, refuse production, and execute end-to-end sharing workflow', async () => {
    const created = await seedDevAccounts();
    expect(created).toBe(3);

    // Idempotent second run creates 0 duplicates
    const secondRun = await seedDevAccounts();
    expect(secondRun).toBe(0);

    // Production guard check
    const prevNodeEnv = env.NODE_ENV;
    env.NODE_ENV = 'production';
    await expect(seedDevAccounts()).rejects.toThrow(/production/i);
    env.NODE_ENV = prevNodeEnv;

    const ownerAgent = request.agent(app);
    const userAAgent = request.agent(app);
    const userBAgent = request.agent(app);

    const ownerLogin = await ownerAgent
      .post('/api/auth/login')
      .send({ email: 'owner@trustvault.test', password: 'Owner@123' });
    expect(ownerLogin.status).toBe(200);

    const userALogin = await userAAgent
      .post('/api/auth/login')
      .send({ email: 'user1@trustvault.test', password: 'User@123' });
    expect(userALogin.status).toBe(200);

    const userBLogin = await userBAgent
      .post('/api/auth/login')
      .send({ email: 'user2@trustvault.test', password: 'User@123' });
    expect(userBLogin.status).toBe(200);

    const pdf = (
      await ownerAgent
        .post('/api/documents/upload')
        .attach('file', Buffer.from('%PDF-1.4\nDemo PDF'), { filename: 'policy.pdf', contentType: 'application/pdf' })
    ).body.document;

    const img = (
      await ownerAgent
        .post('/api/documents/upload')
        .attach('file', Buffer.from('PNGDATA'), { filename: 'badge.png', contentType: 'image/png' })
    ).body.document;

    const vid = (
      await ownerAgent
        .post('/api/documents/upload')
        .attach('file', Buffer.from('MP4VIDEODATA'), { filename: 'walkthrough.mp4', contentType: 'video/mp4' })
    ).body.document;

    // Owner shares PDF with User A (VIEW), Image with User A (DOWNLOAD), Video with User B (VIEW)
    await ownerAgent.post(`/api/documents/${pdf.id}/share`).send({ userId: userALogin.body.user.id, permission: 'VIEW' }).expect(201);
    await ownerAgent.post(`/api/documents/${img.id}/share`).send({ userId: userALogin.body.user.id, permission: 'DOWNLOAD' }).expect(201);
    await ownerAgent.post(`/api/documents/${vid.id}/share`).send({ userId: userBLogin.body.user.id, permission: 'VIEW' }).expect(201);

    // User A sees 2 shared files, previews PDF, denied PDF download, downloads image
    const sharedA = await userAAgent.get('/api/documents/shared');
    expect(sharedA.status).toBe(200);
    expect(sharedA.body.documents).toHaveLength(2);
    await userAAgent.get(`/api/documents/${pdf.id}/preview`).expect(200);
    await userAAgent.get(`/api/documents/${pdf.id}/download`).expect(403);
    await userAAgent.get(`/api/documents/${img.id}/download`).expect(200);

    // User B previews video, then Owner revokes access and User B immediately loses access
    await userBAgent.get(`/api/documents/${vid.id}/preview`).set('Range', 'bytes=0-4').expect(206);
    await ownerAgent.delete(`/api/documents/${vid.id}/share/${userBLogin.body.user.id}`).expect(200);
    await userBAgent.get(`/api/documents/${vid.id}/preview`).expect(403);
  });

  it('15. Persists user profile, uploaded files, shared files, and dashboard stats across logout and re-login', async () => {
    const email = 'persist-user@trustvault.test';
    const password = 'Password123';

    // 1. Register and update profile
    const session1 = request.agent(app);
    const regRes = await session1.post('/api/auth/register').send({
      name: 'Initial Name',
      email,
      password,
    });
    expect(regRes.status).toBe(201);

    await session1.patch('/api/auth/profile').send({ name: 'Persistent User' }).expect(200);

    // 2. Upload a file
    const uploadRes = await session1
      .post('/api/documents/upload')
      .attach('file', Buffer.from('Persisted File Body', 'utf8'), {
        filename: 'persisted-doc.txt',
        contentType: 'text/plain',
      });
    expect(uploadRes.status).toBe(201);
    const docId = uploadRes.body.document.id;

    // 3. Log out
    await session1.post('/api/auth/logout').expect(200);
    await session1.get('/api/documents').expect(401);

    // 4. Log back in with a fresh HTTP agent using the same email
    const session2 = request.agent(app);
    const loginRes = await session2.post('/api/auth/login').send({
      email: 'PERSIST-USER@trustvault.test',
      password,
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.name).toBe('Persistent User');
    expect(loginRes.body.user.storageUsed).toBeGreaterThan(0);

    // 5. Verify My Drive, Dashboard stats, and download all reflect persisted data
    const driveRes = await session2.get('/api/documents');
    expect(driveRes.status).toBe(200);
    expect(driveRes.body.documents).toHaveLength(1);
    expect(driveRes.body.documents[0].id).toBe(docId);

    const dashRes = await session2.get('/api/documents/dashboard');
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.totalDocuments).toBe(1);
    expect(dashRes.body.storageUsed).toBe(uploadRes.body.document.size);

    const dlRes = await session2.get(`/api/documents/${docId}/download`);
    expect(dlRes.status).toBe(200);
    expect(dlRes.text).toBe('Persisted File Body');
  });

  it('16. Supports email-based sharing for registered emails and pending invitations for unregistered emails', async () => {
    const owner = await registerAgent('Owner', 'invite-owner@trustvault.test');
    const existingUser = await registerAgent('Existing', 'existing-recipient@trustvault.test');

    const doc1 = await uploadSampleDocument(owner.agent, 'direct-email-share.pdf', '%PDF-1.4\nDirect');
    const doc2 = await uploadSampleDocument(owner.agent, 'invited-share.txt', 'Invited Secret');
    const doc3 = await uploadSampleDocument(owner.agent, 'revoked-invite.txt', 'Revoked Invite');

    // Share by email with an existing registered user
    const directRes = await owner.agent
      .post(`/api/documents/${doc1.id}/share`)
      .send({ email: 'EXISTING-RECIPIENT@trustvault.test', permission: 'VIEW' });
    expect(directRes.status).toBe(201);
    expect(directRes.body.type).toBe('permission');

    const existingShared = await existingUser.agent.get('/api/documents/shared');
    expect(existingShared.status).toBe(200);
    expect(existingShared.body.documents.map((d) => d.id)).toContain(doc1.id);

    // Share by email with an UNREGISTERED email -> creates PendingInvitation (no anonymous access!)
    const inviteRes = await owner.agent
      .post(`/api/documents/${doc2.id}/share`)
      .send({ email: 'newcomer@trustvault.test', permission: 'DOWNLOAD' });
    expect(inviteRes.status).toBe(201);
    expect(inviteRes.body.type).toBe('invitation');

    const inviteToRevokeRes = await owner.agent
      .post(`/api/documents/${doc3.id}/share`)
      .send({ email: 'newcomer@trustvault.test', permission: 'VIEW' });
    expect(inviteToRevokeRes.status).toBe(201);

    // Owner revokes doc3 pending invitation before newcomer registers
    await owner.agent
      .delete(`/api/documents/${doc3.id}/invitations/${inviteToRevokeRes.body.invitation.id}`)
      .expect(200);

    // Unauthenticated users still cannot access doc2
    await request(app).get(`/api/documents/${doc2.id}/preview`).expect(401);

    // Newcomer registers with invited email -> automatically receives active permission for doc2 (but NOT revoked doc3)
    const newcomer = await registerAgent('Newcomer', 'newcomer@trustvault.test');
    const newcomerShared = await newcomer.agent.get('/api/documents/shared');
    expect(newcomerShared.status).toBe(200);
    expect(newcomerShared.body.documents).toHaveLength(1);
    expect(newcomerShared.body.documents[0].id).toBe(doc2.id);
    expect(newcomerShared.body.documents[0].permission).toBe('DOWNLOAD');

    await newcomer.agent.get(`/api/documents/${doc2.id}/download`).expect(200);
    await newcomer.agent.get(`/api/documents/${doc3.id}/preview`).expect(403);
  });

  it('17. Enforces invitation token email match, single-use, revocation status tracking, and optional SMTP delivery', async () => {
    const sentEmails = [];
    setMailTransportForTest({
      sendMail: async (mail) => {
        sentEmails.push(mail);
        return { messageId: 'test-msg-001' };
      },
    });

    try {
      const owner = await registerAgent('Owner', 'token-owner@trustvault.test');
      const wrongUser = await registerAgent('Wrong User', 'wrong-user@trustvault.test');

      const doc = await uploadSampleDocument(owner.agent, 'board-deck.pdf', '%PDF-1.4\nBoard Deck');

      const inviteRes = await owner.agent
        .post(`/api/documents/${doc.id}/share`)
        .send({ email: 'invited-guest@trustvault.test', permission: 'VIEW' });
      expect(inviteRes.status).toBe(201);
      expect(inviteRes.body.type).toBe('invitation');
      expect(inviteRes.body.inviteUrl).toContain('/invite/');
      expect(inviteRes.body.emailStatus.sent).toBe(true);
      expect(sentEmails).toHaveLength(1);
      expect(sentEmails[0].to).toBe('invited-guest@trustvault.test');

      const rawToken = inviteRes.body.inviteUrl.split('/invite/')[1];

      // Public inspect shows masked email & PENDING status ONLY (never document content)
      const inspectRes = await request(app).get(`/api/invitations/${rawToken}`);
      expect(inspectRes.status).toBe(200);
      expect(inspectRes.body.invitation.status).toBe('PENDING');
      expect(inspectRes.body.invitation.requiresAuth).toBe(true);
      expect(inspectRes.body.invitation.maskedEmail).not.toBe('invited-guest@trustvault.test');

      // Wrong authenticated user cannot accept the invitation
      const wrongAccept = await wrongUser.agent.post(`/api/invitations/${rawToken}/accept`);
      expect(wrongAccept.status).toBe(403);

      // Registering invited user activates invitation automatically AND updates status to ACCEPTED
      const guest = await registerAgent('Guest', 'invited-guest@trustvault.test');

      // Reusing the already-accepted token is blocked with 409 Conflict
      const reuseAttempt = await guest.agent.post(`/api/invitations/${rawToken}/accept`);
      expect(reuseAttempt.status).toBe(409);

      // Owner sees ACCEPTED status in permissions list
      const permsRes = await owner.agent.get(`/api/documents/${doc.id}/permissions`);
      expect(permsRes.status).toBe(200);
      expect(permsRes.body.permissions).toHaveLength(1);
      expect(permsRes.body.invitations[0].status).toBe('ACCEPTED');

      // Second invitation -> revoked by owner -> shows REVOKED status and blocks acceptance
      const invite2Res = await owner.agent
        .post(`/api/documents/${doc.id}/share`)
        .send({ email: 'revoked-guest@trustvault.test', permission: 'DOWNLOAD' });
      expect(invite2Res.status).toBe(201);
      const token2 = invite2Res.body.inviteUrl.split('/invite/')[1];

      await owner.agent
        .delete(`/api/documents/${doc.id}/invitations/${invite2Res.body.invitation.id}`)
        .expect(200);

      const permsAfterRevoke = await owner.agent.get(`/api/documents/${doc.id}/permissions`);
      const revokedRow = permsAfterRevoke.body.invitations.find(
        (i) => i.id === invite2Res.body.invitation.id
      );
      expect(revokedRow.status).toBe('REVOKED');

      const revokedGuest = await registerAgent('Revoked Guest', 'revoked-guest@trustvault.test');
      await revokedGuest.agent.post(`/api/invitations/${token2}/accept`).expect(403);
      await revokedGuest.agent.get(`/api/documents/${doc.id}/preview`).expect(403);
    } finally {
      setMailTransportForTest(null);
    }
  });

  it('18. My Drive and Recent Files include shared files without duplicates, distinguish roles, and update on access/revocation', async () => {
    const owner = await registerAgent('Owner', 'drive-owner@trustvault.test');
    const recipient = await registerAgent('Recipient', 'drive-recipient@trustvault.test');

    const sharedDoc = await uploadSampleDocument(owner.agent, 'shared-roadmap.pdf', '%PDF-1.4\nRoadmap');
    const ownDoc = await uploadSampleDocument(recipient.agent, 'recipient-own.txt', 'My Own File');

    await owner.agent
      .post(`/api/documents/${sharedDoc.id}/share`)
      .send({ email: 'drive-recipient@trustvault.test', permission: 'VIEW' })
      .expect(201);

    // My Drive for recipient shows both owned and shared files with accurate role/owner metadata and zero duplicates
    const driveRes = await recipient.agent.get('/api/documents');
    expect(driveRes.status).toBe(200);
    expect(driveRes.body.documents).toHaveLength(2);
    const ids = driveRes.body.documents.map((d) => d.id);
    expect(new Set(ids).size).toBe(2);

    const sharedEntry = driveRes.body.documents.find((d) => d.id === sharedDoc.id);
    const ownEntry = driveRes.body.documents.find((d) => d.id === ownDoc.id);
    expect(sharedEntry.role).toBe('VIEW');
    expect(sharedEntry.isSharedWithMe).toBe(true);
    expect(sharedEntry.owner.email).toBe('drive-owner@trustvault.test');
    expect(sharedEntry.sharedCount).toBeUndefined();
    expect(ownEntry.role).toBe('OWNER');
    expect(ownEntry.isSharedWithMe).toBe(false);

    // Recipient previews sharedDoc -> Recent Files puts sharedDoc first by most recent activity
    await recipient.agent.get(`/api/documents/${sharedDoc.id}/preview`).expect(200);
    const recentRes = await recipient.agent.get('/api/documents?recent=true');
    expect(recentRes.status).toBe(200);
    expect(recentRes.body.documents[0].id).toBe(sharedDoc.id);

    // Recipient still cannot download VIEW file or delete/share it
    await recipient.agent.get(`/api/documents/${sharedDoc.id}/download`).expect(403);
    await recipient.agent.delete(`/api/documents/${sharedDoc.id}`).expect(403);

    // Owner revokes access -> sharedDoc immediately vanishes from recipient's My Drive and Recent Files
    await owner.agent.delete(`/api/documents/${sharedDoc.id}/share/${recipient.user.id}`).expect(200);
    const driveAfterRevoke = await recipient.agent.get('/api/documents');
    expect(driveAfterRevoke.body.documents.map((d) => d.id)).toEqual([ownDoc.id]);
    const recentAfterRevoke = await recipient.agent.get('/api/documents?recent=true');
    expect(recentAfterRevoke.body.documents.map((d) => d.id)).toEqual([ownDoc.id]);
  });

  it('19. CORS and Bearer JWT flow support registration, login, logout, and immediate token revocation', async () => {
    // CORS preflight succeeds for production Vercel and localhost
    const vercelPreflight = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://trust-vault-kappa-one.vercel.app')
      .set('Access-Control-Request-Method', 'POST');
    expect(vercelPreflight.status).toBe(204);
    expect(vercelPreflight.headers['access-control-allow-origin']).toBe(
      'https://trust-vault-kappa-one.vercel.app'
    );
    expect(vercelPreflight.headers['access-control-allow-credentials']).toBe('true');

    const localPreflight = await request(app)
      .options('/api/auth/register')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST');
    expect(localPreflight.status).toBe(204);
    expect(localPreflight.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    // Disallowed origin gets 403
    const blockedOrigin = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil-attacker.example.com');
    expect(blockedOrigin.status).toBe(403);

    // Registration returns a signed Bearer JWT without relying on cookies
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'JWT User',
      email: 'jwt-flow@trustvault.test',
      password: 'Password123',
    });
    expect(regRes.status).toBe(201);
    expect(typeof regRes.body.token).toBe('string');

    // Bearer JWT authenticates /auth/me without cookies
    const meWithRegToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${regRes.body.token}`);
    expect(meWithRegToken.status).toBe(200);
    expect(meWithRegToken.body.user.email).toBe('jwt-flow@trustvault.test');

    // Logout using Bearer JWT invalidates the server session immediately
    await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${regRes.body.token}`)
      .expect(200);

    await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${regRes.body.token}`)
      .expect(401);

    // Login issues a fresh working Bearer JWT
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'jwt-flow@trustvault.test',
      password: 'Password123',
    });
    expect(loginRes.status).toBe(200);
    expect(typeof loginRes.body.token).toBe('string');

    const meAfterLogin = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    expect(meAfterLogin.status).toBe(200);
    expect(meAfterLogin.body.user.email).toBe('jwt-flow@trustvault.test');
  });
});
