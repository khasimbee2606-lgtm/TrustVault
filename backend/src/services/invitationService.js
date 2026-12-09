import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { recordAuditEvent } from './auditService.js';

export function hashInvitationToken(rawToken) {
  return crypto
    .createHmac('sha256', env.SESSION_SECRET)
    .update(String(rawToken))
    .digest('hex');
}

export function generateInvitationToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function maskEmail(email) {
  const [local, domain] = String(email || '').split('@');
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${'*'.repeat(Math.max(local.length - visible.length, 2))}@${domain}`;
}

/**
 * Automatically activates all valid PENDING invitations matching user.email.
 * Called inside registration and login transactions.
 */
export async function activatePendingInvitationsForUser({ tx, user }) {
  const normalizedEmail = user.email.toLowerCase();
  const now = new Date();

  const pendingInvitations = await tx.pendingInvitation.findMany({
    where: {
      email: normalizedEmail,
      status: 'PENDING',
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    include: {
      document: { select: { id: true, name: true, isTrashed: true } },
    },
  });

  let activatedCount = 0;

  for (const inv of pendingInvitations) {
    if (!inv.document || inv.document.isTrashed) {
      continue;
    }

    await tx.documentPermission.upsert({
      where: {
        documentId_userId: {
          documentId: inv.documentId,
          userId: user.id,
        },
      },
      update: {
        permission: inv.permission,
        grantedById: inv.invitedById,
      },
      create: {
        documentId: inv.documentId,
        userId: user.id,
        grantedById: inv.invitedById,
        permission: inv.permission,
      },
    });

    await tx.pendingInvitation.update({
      where: { id: inv.id },
      data: {
        status: 'ACCEPTED',
        acceptedAt: now,
        acceptedById: user.id,
      },
    });

    activatedCount += 1;
  }

  return activatedCount;
}

/**
 * Validates and accepts a single invitation token for the authenticated user.
 * Enforces email match, ownership/status validity, expiration, and single-use.
 */
export async function acceptInvitationByToken({ rawToken, authenticatedUser }) {
  if (!rawToken || typeof rawToken !== 'string') {
    const err = new Error('Invalid invitation token');
    err.status = 400;
    throw err;
  }

  const tokenHash = hashInvitationToken(rawToken);
  const inv = await prisma.pendingInvitation.findUnique({
    where: { tokenHash },
    include: {
      document: {
        select: { id: true, name: true, isTrashed: true, ownerId: true },
      },
    },
  });

  if (!inv) {
    const err = new Error('Invitation not found or invalid');
    err.status = 404;
    throw err;
  }

  if (inv.status === 'REVOKED') {
    const err = new Error('This invitation has been revoked by the document owner');
    err.status = 403;
    throw err;
  }

  if (inv.status === 'ACCEPTED') {
    const err = new Error('This invitation has already been used and cannot be reused');
    err.status = 409;
    throw err;
  }

  if (inv.expiresAt && inv.expiresAt <= new Date()) {
    const err = new Error('This invitation link has expired');
    err.status = 410;
    throw err;
  }

  if (inv.email.toLowerCase() !== authenticatedUser.email.toLowerCase()) {
    const err = new Error(
      'Email mismatch: please sign in or register with the exact email address that was invited'
    );
    err.status = 403;
    throw err;
  }

  if (!inv.document || inv.document.isTrashed) {
    const err = new Error('The shared document is no longer available');
    err.status = 404;
    throw err;
  }

  return prisma.$transaction(async (tx) => {
    const now = new Date();

    const permission = await tx.documentPermission.upsert({
      where: {
        documentId_userId: {
          documentId: inv.documentId,
          userId: authenticatedUser.id,
        },
      },
      update: {
        permission: inv.permission,
        grantedById: inv.invitedById,
      },
      create: {
        documentId: inv.documentId,
        userId: authenticatedUser.id,
        grantedById: inv.invitedById,
        permission: inv.permission,
      },
    });

    await tx.pendingInvitation.update({
      where: { id: inv.id },
      data: {
        status: 'ACCEPTED',
        acceptedAt: now,
        acceptedById: authenticatedUser.id,
      },
    });

    await recordAuditEvent(
      {
        actorId: authenticatedUser.id,
        actorSnapshot: `${authenticatedUser.email} (${authenticatedUser.id})`,
        action: 'DOCUMENT_SHARE',
        documentId: inv.documentId,
        documentIdSnapshot: inv.documentId,
        documentNameSnapshot: inv.document.name,
        metadata: {
          invitationId: inv.id,
          acceptedByEmail: authenticatedUser.email,
          permission: inv.permission,
          status: 'ACCEPTED',
        },
      },
      tx
    );

    return {
      permission,
      document: {
        id: inv.document.id,
        name: inv.document.name,
      },
    };
  });
}
