import express from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma.js';
import {
  SESSION_COOKIE_NAME,
  generateSessionToken,
  getSessionCookieOptions,
  hashSessionToken,
  requireAuth,
} from '../middleware/auth.js';
import { recordAuditEvent } from '../services/auditService.js';
import { env } from '../config/env.js';

const router = express.Router();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function serializeUser(user, storageUsed = 0) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    storageQuota: Number(user.storageQuota),
    storageUsed: Number(storageUsed),
    createdAt: user.createdAt,
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const idempotencyKey = req.get('X-Idempotency-Key') || null;

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Name must be between 2 and 100 characters' });
    }
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return res.status(400).json({ error: 'Password must contain at least one letter and one number' });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
      });

      await tx.session.create({
        data: {
          tokenHash,
          userId: created.id,
          userAgent: req.get('user-agent')?.slice(0, 255) || null,
          ipAddress: req.ip || null,
          expiresAt,
        },
      });

      // Convert any pending email invitations into active permissions for the newly registered user
      const pendingInvitations = await tx.pendingInvitation.findMany({
        where: { email },
        include: { document: { select: { id: true, name: true, isTrashed: true } } },
      });

      for (const inv of pendingInvitations) {
        if (!inv.document || inv.document.isTrashed) continue;
        await tx.documentPermission.upsert({
          where: {
            documentId_userId: {
              documentId: inv.documentId,
              userId: created.id,
            },
          },
          update: {
            permission: inv.permission,
            grantedById: inv.invitedById,
          },
          create: {
            documentId: inv.documentId,
            userId: created.id,
            grantedById: inv.invitedById,
            permission: inv.permission,
          },
        });
      }

      if (pendingInvitations.length > 0) {
        await tx.pendingInvitation.deleteMany({ where: { email } });
      }

      await recordAuditEvent(
        {
          actorId: created.id,
          actorSnapshot: `${created.email} (${created.id})`,
          action: 'USER_REGISTER',
          metadata: {
            email: created.email,
            claimedInvitations: pendingInvitations.length,
          },
          idempotencyKey,
        },
        tx
      );

      return created;
    });

    res.cookie(SESSION_COOKIE_NAME, rawToken, getSessionCookieOptions());
    return res.status(201).json({ user: serializeUser(user, 0) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const idempotencyKey = req.get('X-Idempotency-Key') || null;

    if (!EMAIL_REGEX.test(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      await tx.session.create({
        data: {
          tokenHash,
          userId: user.id,
          userAgent: req.get('user-agent')?.slice(0, 255) || null,
          ipAddress: req.ip || null,
          expiresAt,
        },
      });

      await recordAuditEvent(
        {
          actorId: user.id,
          actorSnapshot: `${user.email} (${user.id})`,
          action: 'USER_LOGIN',
          metadata: { ipAddress: req.ip || 'unknown' },
          idempotencyKey,
        },
        tx
      );
    });

    const usage = await prisma.document.aggregate({
      where: { ownerId: user.id },
      _sum: { size: true },
    });

    res.cookie(SESSION_COOKIE_NAME, rawToken, getSessionCookieOptions());
    return res.json({ user: serializeUser(user, usage._sum.size || 0) });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (rawToken && typeof rawToken === 'string') {
      const tokenHash = hashSessionToken(rawToken);
      const session = await prisma.session.findUnique({
        where: { tokenHash },
        include: { user: true },
      });

      if (session) {
        await prisma.$transaction(async (tx) => {
          await tx.session.delete({ where: { id: session.id } }).catch(() => {});
          await recordAuditEvent(
            {
              actorId: session.user.id,
              actorSnapshot: `${session.user.email} (${session.user.id})`,
              action: 'USER_LOGOUT',
              metadata: { sessionId: session.id },
            },
            tx
          );
        });
      }
    }

    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    return res.json({ message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const usage = await prisma.document.aggregate({
      where: { ownerId: req.user.id },
      _sum: { size: true },
    });

    return res.json({
      user: serializeUser(req.user, usage._sum.size || 0),
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/profile', requireAuth, async (req, res, next) => {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Name must be between 2 and 100 characters' });
    }

    const [updated, usage] = await Promise.all([
      prisma.user.update({
        where: { id: req.user.id },
        data: { name },
      }),
      prisma.document.aggregate({
        where: { ownerId: req.user.id },
        _sum: { size: true },
      }),
    ]);

    return res.json({ user: serializeUser(updated, usage._sum.size || 0) });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!currentPassword || newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return res.status(400).json({
        error: 'New password must be at least 8 characters and include a letter and a number',
      });
    }

    const userRecord = await prisma.user.findUnique({ where: { id: req.user.id } });
    const matches = await bcrypt.compare(currentPassword, userRecord.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    const newHash = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: req.user.id },
        data: { passwordHash: newHash },
      });

      // Invalidate all other active sessions on password change
      await tx.session.deleteMany({
        where: {
          userId: req.user.id,
          NOT: { id: req.sessionRecord.id },
        },
      });

      await recordAuditEvent(
        {
          actorId: req.user.id,
          actorSnapshot: `${req.user.email} (${req.user.id})`,
          action: 'USER_PASSWORD_CHANGE',
          metadata: { invalidatedOtherSessions: true },
        },
        tx
      );
    });

    return res.json({ message: 'Password updated successfully' });
  } catch (err) {
    next(err);
  }
});

router.get('/sessions', requireAuth, async (req, res, next) => {
  try {
    const sessions = await prisma.session.findMany({
      where: {
        userId: req.user.id,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
    });

    return res.json({
      sessions: sessions.map((s) => ({
        ...s,
        isCurrent: s.id === req.sessionRecord.id,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/sessions/other', requireAuth, async (req, res, next) => {
  try {
    const result = await prisma.session.deleteMany({
      where: {
        userId: req.user.id,
        NOT: { id: req.sessionRecord.id },
      },
    });

    return res.json({ revokedCount: result.count });
  } catch (err) {
    next(err);
  }
});

export default router;
