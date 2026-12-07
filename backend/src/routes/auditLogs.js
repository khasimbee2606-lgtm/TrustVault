import express from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { verifyAuditChain } from '../services/auditService.js';

const router = express.Router();

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const action = typeof req.query.action === 'string' && req.query.action !== 'ALL'
      ? req.query.action
      : null;
    const limit = Math.min(Math.max(Number(req.query.limit || 100), 1), 500);

    const [ownedDocs, uploadedSnapshots, verification] = await Promise.all([
      prisma.document.findMany({
        where: { ownerId: req.user.id },
        select: { id: true },
      }),
      prisma.auditLog.findMany({
        where: {
          actorId: req.user.id,
          action: 'DOCUMENT_UPLOAD',
          documentIdSnapshot: { not: null },
        },
        select: { documentIdSnapshot: true },
      }),
      verifyAuditChain(prisma),
    ]);

    const visibleDocIds = Array.from(
      new Set([
        ...ownedDocs.map((d) => d.id),
        ...uploadedSnapshots.map((s) => s.documentIdSnapshot).filter(Boolean),
      ])
    );

    const logs = await prisma.auditLog.findMany({
      where: {
        ...(action ? { action } : {}),
        OR: [
          { actorId: req.user.id },
          ...(visibleDocIds.length > 0
            ? [{ documentIdSnapshot: { in: visibleDocIds } }]
            : []),
        ],
      },
      orderBy: { sequence: 'desc' },
      take: limit,
      include: {
        actor: { select: { id: true, name: true, email: true } },
        document: { select: { id: true, name: true } },
      },
    });

    const enrichedLogs = logs.map((log) => ({
      ...log,
      verificationStatus: verification.statusById[log.id] || 'TAMPERED',
    }));

    return res.json({
      logs: enrichedLogs,
      verification: {
        valid: verification.valid,
        totalEntries: verification.totalEntries,
        verifiedCount: verification.verifiedCount,
        tamperedCount: verification.tamperedCount,
        brokenAtSequence: verification.brokenAtSequence,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/verify', async (_req, res, next) => {
  try {
    const verification = await verifyAuditChain(prisma);
    return res.json({
      valid: verification.valid,
      totalEntries: verification.totalEntries,
      verifiedCount: verification.verifiedCount,
      tamperedCount: verification.tamperedCount,
      brokenAtSequence: verification.brokenAtSequence,
      tamperedEntryIds: verification.tamperedEntryIds,
    });
  } catch (err) {
    next(err);
  }
});

// Explicitly block any mutation attempts on audit logs via API (G5)
router.all('*', (req, res) => {
  if (req.method !== 'GET') {
    return res.status(403).json({
      error: 'Audit logs are append-only and cannot be modified or deleted',
    });
  }
  return res.status(404).json({ error: 'Audit endpoint not found' });
});

export default router;
