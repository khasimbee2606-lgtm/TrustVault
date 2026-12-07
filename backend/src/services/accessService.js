import { prisma } from '../lib/prisma.js';

/**
 * Authorizes a user's requested operation against live PostgreSQL permissions.
 * Never caches permissions or relies on client-supplied roles/tokens.
 *
 * @param {object} params
 * @param {string} params.userId
 * @param {string} params.documentId
 * @param {'VIEW' | 'DOWNLOAD' | 'OWNER'} params.requiredLevel
 * @param {boolean} [params.allowTrashedOwner=false]
 */
export async function authorizeDocumentAccess({
  userId,
  documentId,
  requiredLevel,
  allowTrashedOwner = false,
}) {
  if (!userId || !documentId) {
    return { allowed: false, status: 400, message: 'Invalid document request' };
  }

  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: {
      owner: {
        select: { id: true, name: true, email: true },
      },
      permissions: {
        where: { userId },
        take: 1,
      },
    },
  });

  if (!doc) {
    return { allowed: false, status: 404, message: 'Document not found' };
  }

  const isOwner = doc.ownerId === userId;

  if (doc.isTrashed) {
    if (isOwner && allowTrashedOwner) {
      return { allowed: true, role: 'OWNER', doc };
    }
    return {
      allowed: false,
      status: isOwner ? 409 : 403,
      message: isOwner ? 'Document is in Trash. Restore it before accessing.' : 'Access denied',
    };
  }

  if (isOwner) {
    return { allowed: true, role: 'OWNER', doc };
  }

  if (requiredLevel === 'OWNER') {
    return {
      allowed: false,
      status: 403,
      message: 'Only the document owner can perform this operation',
    };
  }

  const activePermission = doc.permissions[0];
  if (!activePermission) {
    return {
      allowed: false,
      status: 403,
      message: 'Access denied: you do not have permission for this document',
    };
  }

  if (requiredLevel === 'DOWNLOAD' && activePermission.permission !== 'DOWNLOAD') {
    return {
      allowed: false,
      status: 403,
      message: 'Access denied: DOWNLOAD permission is required',
    };
  }

  return {
    allowed: true,
    role: activePermission.permission,
    doc,
  };
}
