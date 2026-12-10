import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import { prisma } from '../lib/prisma.js';
import { requireAuth } from '../middleware/auth.js';
import { uploadMiddleware, resolveNormalizedMimeType } from '../middleware/upload.js';
import { authorizeDocumentAccess } from '../services/accessService.js';
import { recordAuditEvent } from '../services/auditService.js';
import {
  generateInvitationToken,
  hashInvitationToken,
} from '../services/invitationService.js';
import { sendInvitationEmail } from '../services/emailService.js';
import { env } from '../config/env.js';

const router = express.Router();

router.use(requireAuth);

function resolveStoragePath(storageKey) {
  const safeKey = path.basename(storageKey);
  const baseDir = path.resolve(env.UPLOAD_DIR);
  const resolved = path.resolve(baseDir, safeKey);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolved;
}

function sanitizeDisplayName(rawName) {
  return String(rawName || 'untitled')
    .replace(/[\\/\0\r\n]/g, '_')
    .trim()
    .slice(0, 200) || 'untitled';
}

function buildContentDisposition(dispositionType, filename) {
  const asciiFallback = sanitizeDisplayName(filename).replace(/[^\x20-\x7E]/g, '_').replace(/"/g, "'");
  const encoded = encodeURIComponent(filename);
  return `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

function computeFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function serializeDocument(doc, role = 'OWNER', extra = {}) {
  const isOwner = role === 'OWNER';
  return {
    id: doc.id,
    name: doc.name,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    size: Number(doc.size),
    checksumSha256: doc.checksumSha256,
    isStarred: isOwner ? doc.isStarred : false,
    isTrashed: doc.isTrashed,
    trashedAt: doc.trashedAt,
    lastAccessedAt: doc.lastAccessedAt,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    role,
    isSharedWithMe: !isOwner,
    owner: doc.owner
      ? { id: doc.owner.id, name: doc.owner.name, email: doc.owner.email }
      : undefined,
    sharedCount: isOwner ? doc._count?.permissions : undefined,
    ...extra,
  };
}

// Dashboard summary
router.get('/dashboard', async (req, res, next) => {
  try {
    const userId = req.user.id;

    const [
      usageAgg,
      totalDocuments,
      trashedDocuments,
      sharedByMeCount,
      sharedWithMeCount,
      recentFiles,
      ownedDocIds,
    ] = await Promise.all([
      prisma.document.aggregate({
        where: { ownerId: userId },
        _sum: { size: true },
      }),
      prisma.document.count({
        where: { ownerId: userId, isTrashed: false },
      }),
      prisma.document.count({
        where: { ownerId: userId, isTrashed: true },
      }),
      prisma.document.count({
        where: {
          ownerId: userId,
          isTrashed: false,
          permissions: { some: {} },
        },
      }),
      prisma.documentPermission.count({
        where: {
          userId,
          document: { isTrashed: false },
        },
      }),
      prisma.document.findMany({
        where: { ownerId: userId, isTrashed: false },
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: { _count: { select: { permissions: true } } },
      }),
      prisma.document.findMany({
        where: { ownerId: userId },
        select: { id: true },
      }),
    ]);

    const docIds = ownedDocIds.map((d) => d.id);

    const recentActivity = await prisma.auditLog.findMany({
      where: {
        OR: [
          { actorId: userId },
          ...(docIds.length > 0 ? [{ documentId: { in: docIds } }] : []),
        ],
      },
      orderBy: { sequence: 'desc' },
      take: 8,
      include: {
        actor: { select: { id: true, name: true, email: true } },
      },
    });

    return res.json({
      storageUsed: Number(usageAgg._sum.size || 0),
      storageQuota: Number(req.user.storageQuota),
      totalDocuments,
      trashedDocuments,
      sharedByMeCount,
      sharedWithMeCount,
      recentFiles: recentFiles.map((d) => serializeDocument(d, 'OWNER')),
      recentActivity,
    });
  } catch (err) {
    next(err);
  }
});

// List owned and shared non-trashed documents (My Drive, Recent Files, Starred)
router.get('/', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const sort = req.query.sort === 'name' || req.query.sort === 'size' ? req.query.sort : 'date';
    const order = req.query.order === 'asc' ? 'asc' : 'desc';
    const starredOnly = req.query.starred === 'true';
    const recentOnly = req.query.recent === 'true';

    let orderBy;
    if (sort === 'name') {
      orderBy = { name: order };
    } else if (sort === 'size') {
      orderBy = { size: order };
    } else if (recentOnly) {
      orderBy = [{ lastAccessedAt: { sort: 'desc', nulls: 'last' } }, { updatedAt: 'desc' }];
    } else {
      orderBy = { createdAt: order };
    }

    const docs = await prisma.document.findMany({
      where: {
        isTrashed: false,
        ...(starredOnly
          ? { ownerId: req.user.id, isStarred: true }
          : {
              OR: [
                { ownerId: req.user.id },
                { permissions: { some: { userId: req.user.id } } },
              ],
            }),
        ...(q
          ? {
              name: {
                contains: q,
                mode: 'insensitive',
              },
            }
          : {}),
      },
      orderBy,
      include: {
        owner: { select: { id: true, name: true, email: true } },
        permissions: {
          where: { userId: req.user.id },
          select: { permission: true, createdAt: true },
          take: 1,
        },
        _count: { select: { permissions: true } },
      },
    });

    let serialized = docs
      .map((d) => {
        const isOwner = d.ownerId === req.user.id;
        const perm = d.permissions[0];
        if (!isOwner && !perm) return null;

        const role = isOwner ? 'OWNER' : perm.permission;
        return serializeDocument(d, role, {
          permission: role,
          sharedAt: !isOwner ? perm.createdAt : undefined,
        });
      })
      .filter(Boolean);

    if (recentOnly && sort === 'date') {
      const activityTime = (doc) =>
        Math.max(
          doc.lastAccessedAt ? new Date(doc.lastAccessedAt).getTime() : 0,
          doc.updatedAt ? new Date(doc.updatedAt).getTime() : 0,
          doc.sharedAt ? new Date(doc.sharedAt).getTime() : 0,
          doc.createdAt ? new Date(doc.createdAt).getTime() : 0
        );
      serialized.sort((a, b) =>
        order === 'asc' ? activityTime(a) - activityTime(b) : activityTime(b) - activityTime(a)
      );
      serialized = serialized.slice(0, 25);
    }

    return res.json({ documents: serialized });
  } catch (err) {
    next(err);
  }
});

// List documents shared WITH the current user
router.get('/shared', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const permissions = await prisma.documentPermission.findMany({
      where: {
        userId: req.user.id,
        document: {
          isTrashed: false,
          ...(q
            ? {
                name: {
                  contains: q,
                  mode: 'insensitive',
                },
              }
            : {}),
        },
      },
      include: {
        document: {
          include: {
            owner: { select: { id: true, name: true, email: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const documents = permissions.map((p) => ({
      ...serializeDocument(p.document, p.permission),
      permission: p.permission,
      sharedAt: p.createdAt,
    }));

    return res.json({ documents });
  } catch (err) {
    next(err);
  }
});

// List trashed documents owned by current user
router.get('/trash', async (req, res, next) => {
  try {
    const docs = await prisma.document.findMany({
      where: {
        ownerId: req.user.id,
        isTrashed: true,
      },
      orderBy: { trashedAt: 'desc' },
    });

    return res.json({
      documents: docs.map((d) => serializeDocument(d, 'OWNER')),
    });
  } catch (err) {
    next(err);
  }
});

// Upload a document to private storage
router.post('/upload', uploadMiddleware.single('file'), async (req, res, next) => {
  const uploadedFile = req.file;
  if (!uploadedFile) {
    return res.status(400).json({ error: 'No file provided for upload' });
  }

  try {
    const idempotencyKey = req.get('X-Idempotency-Key') || null;
    const usage = await prisma.document.aggregate({
      where: { ownerId: req.user.id },
      _sum: { size: true },
    });

    const currentUsed = Number(usage._sum.size || 0);
    const quota = Number(req.user.storageQuota);

    if (currentUsed + uploadedFile.size > quota) {
      await fsp.unlink(uploadedFile.path).catch(() => {});
      return res.status(413).json({ error: 'Storage quota exceeded' });
    }

    const checksumSha256 = await computeFileSha256(uploadedFile.path);
    const displayName = sanitizeDisplayName(req.body?.name || uploadedFile.originalname);
    const originalName = sanitizeDisplayName(uploadedFile.originalname);
    const normalizedMimeType = resolveNormalizedMimeType(uploadedFile.originalname, uploadedFile.mimetype);

    const createdDoc = await prisma.$transaction(async (tx) => {
      const doc = await tx.document.create({
        data: {
          ownerId: req.user.id,
          name: displayName,
          originalName,
          mimeType: normalizedMimeType,
          size: BigInt(uploadedFile.size),
          storageKey: uploadedFile.filename,
          checksumSha256,
        },
      });

      await recordAuditEvent(
        {
          actorId: req.user.id,
          actorSnapshot: `${req.user.email} (${req.user.id})`,
          action: 'DOCUMENT_UPLOAD',
          documentId: doc.id,
          documentIdSnapshot: doc.id,
          documentNameSnapshot: doc.name,
          metadata: {
            mimeType: doc.mimeType,
            size: Number(doc.size),
            checksumSha256,
          },
          idempotencyKey,
        },
        tx
      );

      return doc;
    });

    return res.status(201).json({
      document: serializeDocument(createdDoc, 'OWNER'),
    });
  } catch (err) {
    await fsp.unlink(uploadedFile.path).catch(() => {});
    next(err);
  }
});

// Get authorized document metadata
router.get('/:id', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'VIEW',
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    return res.json({
      document: serializeDocument(auth.doc, auth.role),
    });
  } catch (err) {
    next(err);
  }
});

// Inline document preview & authorized HTTP Range streaming (VIEW, DOWNLOAD, OWNER)
router.get('/:id/preview', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'VIEW',
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    const filePath = resolveStoragePath(auth.doc.storageKey);
    const stat = await fsp.stat(filePath);
    const fileSize = stat.size;
    const rangeHeader = req.headers.range;
    const isThumbnail = req.query.thumbnail === '1';

    let start = 0;
    let end = fileSize > 0 ? fileSize - 1 : 0;
    let isRangeRequest = false;

    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!match || (match[1] === '' && match[2] === '')) {
        res.setHeader('Content-Range', `bytes */${fileSize}`);
        return res.status(416).json({ error: 'Invalid Range header' });
      }
      if (match[1] === '') {
        const suffixLength = Number(match[2]);
        start = Math.max(fileSize - suffixLength, 0);
        end = Math.max(fileSize - 1, 0);
      } else {
        start = Number(match[1]);
        end = match[2] ? Math.min(Number(match[2]), Math.max(fileSize - 1, 0)) : Math.max(fileSize - 1, 0);
      }

      if (Number.isNaN(start) || Number.isNaN(end) || start > end || (fileSize > 0 && start >= fileSize)) {
        res.setHeader('Content-Range', `bytes */${fileSize}`);
        return res.status(416).json({ error: 'Requested range not satisfiable' });
      }
      isRangeRequest = true;
    }

    if (!isThumbnail) {
      const idempotencyKey = req.get('X-Idempotency-Key') || null;
      let shouldRecordAudit = true;

      if (isRangeRequest) {
        if (start > 0) {
          shouldRecordAudit = false;
        } else {
          const recentAccess = await prisma.auditLog.findFirst({
            where: {
              actorId: req.user.id,
              documentId: auth.doc.id,
              action: 'DOCUMENT_ACCESS',
              createdAt: { gte: new Date(Date.now() - 5000) },
            },
            select: { id: true },
          });
          if (recentAccess) {
            shouldRecordAudit = false;
          }
        }
      }

      if (shouldRecordAudit) {
        await prisma.$transaction(async (tx) => {
          await tx.document.update({
            where: { id: auth.doc.id },
            data: { lastAccessedAt: new Date() },
          });

          await recordAuditEvent(
            {
              actorId: req.user.id,
              actorSnapshot: `${req.user.email} (${req.user.id})`,
              action: 'DOCUMENT_ACCESS',
              documentId: auth.doc.id,
              documentIdSnapshot: auth.doc.id,
              documentNameSnapshot: auth.doc.name,
              metadata: {
                mode: isRangeRequest ? 'stream' : 'preview',
                role: auth.role,
              },
              idempotencyKey,
            },
            tx
          );
        });
      }
    }

    res.setHeader('Content-Type', auth.doc.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', buildContentDisposition('inline', auth.doc.name));
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-TrustVault-Role', auth.role);

    if (isRangeRequest && fileSize > 0) {
      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
      res.setHeader('Content-Length', String(chunkSize));
      const stream = fs.createReadStream(filePath, { start, end });
      stream.on('error', next);
      return stream.pipe(res);
    }

    res.setHeader('Content-Length', String(fileSize));
    const stream = fs.createReadStream(filePath);
    stream.on('error', next);
    return stream.pipe(res);
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return res.status(404).json({ error: 'Stored file missing on server' });
    }
    next(err);
  }
});

// Document download (OWNER or DOWNLOAD permission only - strictly forbids VIEW)
router.get('/:id/download', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'DOWNLOAD',
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    const filePath = resolveStoragePath(auth.doc.storageKey);
    await fsp.access(filePath, fs.constants.R_OK);

    const idempotencyKey = req.get('X-Idempotency-Key') || null;

    await prisma.$transaction(async (tx) => {
      await tx.document.update({
        where: { id: auth.doc.id },
        data: { lastAccessedAt: new Date() },
      });

      await recordAuditEvent(
        {
          actorId: req.user.id,
          actorSnapshot: `${req.user.email} (${req.user.id})`,
          action: 'DOCUMENT_DOWNLOAD',
          documentId: auth.doc.id,
          documentIdSnapshot: auth.doc.id,
          documentNameSnapshot: auth.doc.name,
          metadata: {
            role: auth.role,
            size: Number(auth.doc.size),
          },
          idempotencyKey,
        },
        tx
      );
    });

    res.setHeader('Content-Type', auth.doc.mimeType || 'application/octet-stream');
    res.setHeader('Content-Disposition', buildContentDisposition('attachment', auth.doc.name));
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const stream = fs.createReadStream(filePath);
    stream.on('error', next);
    stream.pipe(res);
  } catch (err) {
    if (err?.code === 'ENOENT') {
      return res.status(404).json({ error: 'Stored file missing on server' });
    }
    next(err);
  }
});

// Rename or star/unstar document (OWNER only)
router.patch('/:id', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'OWNER',
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    const updates = {};
    let renamedFrom = null;
    let renamedTo = null;

    if (typeof req.body?.name === 'string') {
      const cleaned = sanitizeDisplayName(req.body.name);
      if (!cleaned) {
        return res.status(400).json({ error: 'Document name cannot be empty' });
      }
      if (cleaned !== auth.doc.name) {
        updates.name = cleaned;
        renamedFrom = auth.doc.name;
        renamedTo = cleaned;
      }
    }

    if (typeof req.body?.isStarred === 'boolean') {
      updates.isStarred = req.body.isStarred;
    }

    if (Object.keys(updates).length === 0) {
      return res.json({ document: serializeDocument(auth.doc, 'OWNER') });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const doc = await tx.document.update({
        where: { id: auth.doc.id },
        data: updates,
        include: { _count: { select: { permissions: true } } },
      });

      if (renamedTo) {
        await recordAuditEvent(
          {
            actorId: req.user.id,
            actorSnapshot: `${req.user.email} (${req.user.id})`,
            action: 'DOCUMENT_RENAME',
            documentId: doc.id,
            documentIdSnapshot: doc.id,
            documentNameSnapshot: doc.name,
            metadata: { from: renamedFrom, to: renamedTo },
          },
          tx
        );
      }

      return doc;
    });

    return res.json({ document: serializeDocument(updated, 'OWNER') });
  } catch (err) {
    next(err);
  }
});

// Restore document from Trash (OWNER only)
router.post('/:id/restore', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'OWNER',
      allowTrashedOwner: true,
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    if (!auth.doc.isTrashed) {
      return res.json({ document: serializeDocument(auth.doc, 'OWNER') });
    }

    const restored = await prisma.$transaction(async (tx) => {
      const doc = await tx.document.update({
        where: { id: auth.doc.id },
        data: { isTrashed: false, trashedAt: null },
      });

      await recordAuditEvent(
        {
          actorId: req.user.id,
          actorSnapshot: `${req.user.email} (${req.user.id})`,
          action: 'DOCUMENT_RESTORE',
          documentId: doc.id,
          documentIdSnapshot: doc.id,
          documentNameSnapshot: doc.name,
        },
        tx
      );

      return doc;
    });

    return res.json({ document: serializeDocument(restored, 'OWNER') });
  } catch (err) {
    next(err);
  }
});

// Delete document (OWNER only: soft-delete to Trash, or permanent delete when ?permanent=true)
router.delete('/:id', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'OWNER',
      allowTrashedOwner: true,
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    const permanent = req.query.permanent === 'true';
    const idempotencyKey = req.get('X-Idempotency-Key') || null;

    if (permanent) {
      const filePath = resolveStoragePath(auth.doc.storageKey);

      await prisma.$transaction(async (tx) => {
        await tx.document.delete({
          where: { id: auth.doc.id },
        });

        await recordAuditEvent(
          {
            actorId: req.user.id,
            actorSnapshot: `${req.user.email} (${req.user.id})`,
            action: 'DOCUMENT_DELETE',
            documentId: null,
            documentIdSnapshot: auth.doc.id,
            documentNameSnapshot: auth.doc.name,
            metadata: { mode: 'permanent' },
            idempotencyKey,
          },
          tx
        );
      });

      await fsp.unlink(filePath).catch(() => {});
      return res.json({ message: 'Document permanently deleted', mode: 'permanent' });
    }

    if (auth.doc.isTrashed) {
      return res.json({ message: 'Document is already in Trash', mode: 'trash' });
    }

    await prisma.$transaction(async (tx) => {
      // Immediately revoke any active shares and pending invitations when moving to Trash
      await tx.documentPermission.deleteMany({
        where: { documentId: auth.doc.id },
      });
      await tx.pendingInvitation.updateMany({
        where: { documentId: auth.doc.id, status: 'PENDING' },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });

      await tx.document.update({
        where: { id: auth.doc.id },
        data: { isTrashed: true, trashedAt: new Date() },
      });

      await recordAuditEvent(
        {
          actorId: req.user.id,
          actorSnapshot: `${req.user.email} (${req.user.id})`,
          action: 'DOCUMENT_DELETE',
          documentId: auth.doc.id,
          documentIdSnapshot: auth.doc.id,
          documentNameSnapshot: auth.doc.name,
          metadata: { mode: 'trash' },
          idempotencyKey,
        },
        tx
      );
    });

    return res.json({ message: 'Document moved to Trash', mode: 'trash' });
  } catch (err) {
    next(err);
  }
});

// List active permissions & pending email invitations for a document (OWNER only)
router.get('/:id/permissions', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'OWNER',
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    const [permissions, invitations] = await Promise.all([
      prisma.documentPermission.findMany({
        where: { documentId: auth.doc.id },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.pendingInvitation.findMany({
        where: { documentId: auth.doc.id },
        select: {
          id: true,
          documentId: true,
          email: true,
          permission: true,
          status: true,
          expiresAt: true,
          acceptedAt: true,
          revokedAt: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return res.json({ permissions, invitations });
  } catch (err) {
    next(err);
  }
});

// Grant sharing permission by userId or email (creates PendingInvitation for unregistered emails)
router.post('/:id/share', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'OWNER',
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    const targetUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const targetEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const permission = req.body?.permission;
    const idempotencyKey = req.get('X-Idempotency-Key') || null;

    if (!targetUserId && !targetEmail) {
      return res.status(400).json({ error: 'Recipient email or userId is required' });
    }
    if (permission !== 'VIEW' && permission !== 'DOWNLOAD') {
      return res.status(400).json({ error: 'Permission must be VIEW or DOWNLOAD' });
    }

    let targetUser = null;
    if (targetUserId) {
      targetUser = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, name: true, email: true },
      });
      if (!targetUser) {
        return res.status(404).json({ error: 'Recipient user not found' });
      }
    } else {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
        return res.status(400).json({ error: 'Please enter a valid email address' });
      }
      if (targetEmail === req.user.email.toLowerCase()) {
        return res.status(400).json({ error: 'You cannot share a document with yourself' });
      }
      targetUser = await prisma.user.findUnique({
        where: { email: targetEmail },
        select: { id: true, name: true, email: true },
      });
    }

    if (targetUser) {
      if (targetUser.id === req.user.id) {
        return res.status(400).json({ error: 'You cannot share a document with yourself' });
      }

      const existingPerm = await prisma.documentPermission.findUnique({
        where: {
          documentId_userId: {
            documentId: auth.doc.id,
            userId: targetUser.id,
          },
        },
      });

      if (existingPerm) {
        return res.status(409).json({
          error: `${targetUser.name} already has ${existingPerm.permission} access. Update or revoke their permission from the list below.`,
        });
      }

      const savedPermission = await prisma.$transaction(async (tx) => {
        const perm = await tx.documentPermission.create({
          data: {
            documentId: auth.doc.id,
            userId: targetUser.id,
            grantedById: req.user.id,
            permission,
          },
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        });

        await recordAuditEvent(
          {
            actorId: req.user.id,
            actorSnapshot: `${req.user.email} (${req.user.id})`,
            action: 'DOCUMENT_SHARE',
            documentId: auth.doc.id,
            documentIdSnapshot: auth.doc.id,
            documentNameSnapshot: auth.doc.name,
            metadata: {
              targetUserId: targetUser.id,
              targetUserEmail: targetUser.email,
              permission,
            },
            idempotencyKey,
          },
          tx
        );

        return perm;
      });

      return res.status(201).json({ type: 'permission', permission: savedPermission });
    }

    // Recipient email is unregistered -> create a PendingInvitation with secure token (requires authentication after registering)
    const existingInvitation = await prisma.pendingInvitation.findFirst({
      where: {
        documentId: auth.doc.id,
        email: targetEmail,
        status: 'PENDING',
      },
    });

    if (existingInvitation) {
      return res.status(409).json({
        error: `${targetEmail} already has a pending ${existingInvitation.permission} invitation. Update or revoke it below.`,
      });
    }

    const rawToken = generateInvitationToken();
    const tokenHash = hashInvitationToken(rawToken);
    const expiresAt = new Date(Date.now() + env.INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);
    const inviteUrl = `${env.CLIENT_ORIGIN}/invite/${rawToken}`;

    const savedInvitation = await prisma.$transaction(async (tx) => {
      const inv = await tx.pendingInvitation.create({
        data: {
          documentId: auth.doc.id,
          email: targetEmail,
          invitedById: req.user.id,
          permission,
          status: 'PENDING',
          tokenHash,
          expiresAt,
        },
        select: {
          id: true,
          documentId: true,
          email: true,
          permission: true,
          status: true,
          expiresAt: true,
          acceptedAt: true,
          revokedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      await recordAuditEvent(
        {
          actorId: req.user.id,
          actorSnapshot: `${req.user.email} (${req.user.id})`,
          action: 'DOCUMENT_SHARE',
          documentId: auth.doc.id,
          documentIdSnapshot: auth.doc.id,
          documentNameSnapshot: auth.doc.name,
          metadata: {
            invitedEmail: targetEmail,
            invitationId: inv.id,
            status: 'PENDING',
            permission,
          },
          idempotencyKey,
        },
        tx
      );

      return inv;
    });

    const emailStatus = await sendInvitationEmail({
      toEmail: targetEmail,
      inviterName: req.user.name,
      inviterEmail: req.user.email,
      documentName: auth.doc.name,
      permission,
      inviteUrl,
    });

    return res.status(201).json({
      type: 'invitation',
      invitation: savedInvitation,
      inviteUrl,
      emailStatus,
    });
  } catch (err) {
    next(err);
  }
});

// Update existing sharing permission (OWNER only)
router.patch('/:id/share/:targetUserId', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'OWNER',
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    const { targetUserId } = req.params;
    const permission = req.body?.permission;
    const idempotencyKey = req.get('X-Idempotency-Key') || null;

    if (permission !== 'VIEW' && permission !== 'DOWNLOAD') {
      return res.status(400).json({ error: 'Permission must be VIEW or DOWNLOAD' });
    }

    const existing = await prisma.documentPermission.findUnique({
      where: {
        documentId_userId: {
          documentId: auth.doc.id,
          userId: targetUserId,
        },
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Active sharing permission not found' });
    }

    if (existing.permission === permission) {
      return res.json({ permission: existing });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const perm = await tx.documentPermission.update({
        where: { id: existing.id },
        data: { permission, grantedById: req.user.id },
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      });

      await recordAuditEvent(
        {
          actorId: req.user.id,
          actorSnapshot: `${req.user.email} (${req.user.id})`,
          action: 'DOCUMENT_SHARE',
          documentId: auth.doc.id,
          documentIdSnapshot: auth.doc.id,
          documentNameSnapshot: auth.doc.name,
          metadata: {
            targetUserId: existing.user.id,
            targetUserEmail: existing.user.email,
            updatedFrom: existing.permission,
            permission,
          },
          idempotencyKey,
        },
        tx
      );

      return perm;
    });

    return res.json({ permission: updated });
  } catch (err) {
    next(err);
  }
});

// Immediately revoke sharing permission (OWNER only)
router.delete('/:id/share/:targetUserId', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'OWNER',
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    const { targetUserId } = req.params;
    const idempotencyKey = req.get('X-Idempotency-Key') || null;

    const existing = await prisma.documentPermission.findUnique({
      where: {
        documentId_userId: {
          documentId: auth.doc.id,
          userId: targetUserId,
        },
      },
      include: {
        user: { select: { id: true, email: true } },
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Active sharing permission not found' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.documentPermission.delete({
        where: { id: existing.id },
      });

      await recordAuditEvent(
        {
          actorId: req.user.id,
          actorSnapshot: `${req.user.email} (${req.user.id})`,
          action: 'ACCESS_REVOKE',
          documentId: auth.doc.id,
          documentIdSnapshot: auth.doc.id,
          documentNameSnapshot: auth.doc.name,
          metadata: {
            revokedUserId: existing.user.id,
            revokedUserEmail: existing.user.email,
            previousPermission: existing.permission,
          },
          idempotencyKey,
        },
        tx
      );
    });

    return res.json({ message: 'Access immediately revoked' });
  } catch (err) {
    next(err);
  }
});

// Update pending invitation permission (OWNER only)
router.patch('/:id/invitations/:invitationId', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'OWNER',
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    const permission = req.body?.permission;
    if (permission !== 'VIEW' && permission !== 'DOWNLOAD') {
      return res.status(400).json({ error: 'Permission must be VIEW or DOWNLOAD' });
    }

    const existing = await prisma.pendingInvitation.findFirst({
      where: {
        id: req.params.invitationId,
        documentId: auth.doc.id,
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Invitation not found' });
    }
    if (existing.status !== 'PENDING') {
      return res.status(400).json({ error: `Cannot update an invitation with status ${existing.status}` });
    }

    const updated = await prisma.pendingInvitation.update({
      where: { id: existing.id },
      data: { permission },
      select: {
        id: true,
        documentId: true,
        email: true,
        permission: true,
        status: true,
        expiresAt: true,
        acceptedAt: true,
        revokedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return res.json({ invitation: updated });
  } catch (err) {
    next(err);
  }
});

// Revoke pending invitation immediately (OWNER only)
router.delete('/:id/invitations/:invitationId', async (req, res, next) => {
  try {
    const auth = await authorizeDocumentAccess({
      userId: req.user.id,
      documentId: req.params.id,
      requiredLevel: 'OWNER',
    });

    if (!auth.allowed) {
      return res.status(auth.status).json({ error: auth.message });
    }

    const existing = await prisma.pendingInvitation.findFirst({
      where: {
        id: req.params.invitationId,
        documentId: auth.doc.id,
      },
    });

    if (!existing) {
      return res.status(404).json({ error: 'Invitation not found' });
    }
    if (existing.status === 'REVOKED') {
      return res.status(409).json({ error: 'Invitation is already revoked' });
    }
    if (existing.status === 'ACCEPTED') {
      return res.status(400).json({
        error: 'Invitation was already accepted; revoke the user from Active Access above instead.',
      });
    }

    await prisma.$transaction(async (tx) => {
      await tx.pendingInvitation.update({
        where: { id: existing.id },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });
      await recordAuditEvent(
        {
          actorId: req.user.id,
          actorSnapshot: `${req.user.email} (${req.user.id})`,
          action: 'ACCESS_REVOKE',
          documentId: auth.doc.id,
          documentIdSnapshot: auth.doc.id,
          documentNameSnapshot: auth.doc.name,
          metadata: {
            revokedInvitedEmail: existing.email,
            invitationId: existing.id,
            previousPermission: existing.permission,
          },
        },
        tx
      );
    });

    return res.json({ message: 'Pending invitation revoked' });
  } catch (err) {
    next(err);
  }
});

export default router;
