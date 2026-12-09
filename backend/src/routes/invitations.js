import express from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import {
  acceptInvitationByToken,
  hashInvitationToken,
  maskEmail,
} from '../services/invitationService.js';

const router = express.Router();

// Public status inspection ONLY — never exposes document content or grants anonymous access
router.get('/:token', async (req, res, next) => {
  try {
    const rawToken = req.params.token;
    if (!rawToken) {
      return res.status(400).json({ error: 'Invitation token is required' });
    }

    const tokenHash = hashInvitationToken(rawToken);
    const inv = await prisma.pendingInvitation.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        email: true,
        permission: true,
        status: true,
        expiresAt: true,
        invitedBy: { select: { name: true } },
      },
    });

    if (!inv) {
      return res.status(404).json({ error: 'Invitation link is invalid or does not exist' });
    }

    const isExpired = Boolean(inv.expiresAt && inv.expiresAt <= new Date());

    return res.json({
      invitation: {
        status: isExpired && inv.status === 'PENDING' ? 'EXPIRED' : inv.status,
        permission: inv.permission,
        maskedEmail: maskEmail(inv.email),
        inviterName: inv.invitedBy?.name || 'A TrustVault user',
        expiresAt: inv.expiresAt,
        requiresAuth: true,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Authenticated acceptance of an invitation token (verifies email match + single-use)
router.post('/:token/accept', requireAuth, async (req, res, next) => {
  try {
    const result = await acceptInvitationByToken({
      rawToken: req.params.token,
      authenticatedUser: req.user,
    });

    return res.json({
      message: 'Invitation accepted. Document is now available in Shared With Me.',
      ...result,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
