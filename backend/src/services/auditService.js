import crypto from 'node:crypto';
import { prisma as defaultPrisma } from '../lib/prisma.js';

export const GENESIS_HASH = '0'.repeat(64);
const AUDIT_ADVISORY_LOCK_ID = 88421001;

/**
 * Recursively sorts object keys for deterministic JSON serialization
 * so hash computation and verification are always invariant to key order.
 */
export function canonicalizeJson(value) {
  if (value === null || value === undefined) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.map(canonicalizeJson);
  }
  if (typeof value === 'object') {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      const v = value[key];
      if (v !== undefined) {
        sorted[key] = canonicalizeJson(v);
      }
    }
    return sorted;
  }
  return value;
}

/**
 * Computes SHA-256 hash for an audit log entry chained to previousHash.
 */
export function computeAuditHash({
  sequence,
  actorSnapshot,
  action,
  documentIdSnapshot,
  documentNameSnapshot,
  metadata,
  timestampIso,
  previousHash,
}) {
  const payload = JSON.stringify({
    sequence: Number(sequence),
    actorSnapshot: actorSnapshot ?? '',
    action: String(action),
    documentIdSnapshot: documentIdSnapshot ?? null,
    documentNameSnapshot: documentNameSnapshot ?? null,
    metadata: canonicalizeJson(metadata ?? null),
    timestampIso: String(timestampIso),
    previousHash: String(previousHash),
  });

  return crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
}

/**
 * Appends a single tamper-evident audit entry inside a serialized transaction.
 * Uses PostgreSQL advisory lock + idempotencyKey to prevent race forks and retry duplicates.
 */
export async function recordAuditEvent(
  {
    actorId = null,
    actorSnapshot,
    action,
    documentId = null,
    documentIdSnapshot = null,
    documentNameSnapshot = null,
    metadata = null,
    idempotencyKey = null,
  },
  txClient = null
) {
  const execute = async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AUDIT_ADVISORY_LOCK_ID})`;

    if (idempotencyKey) {
      const existing = await tx.auditLog.findUnique({
        where: { idempotencyKey },
      });
      if (existing) {
        return existing;
      }
    }

    const lastEntry = await tx.auditLog.findFirst({
      orderBy: { sequence: 'desc' },
      select: { sequence: true, currentHash: true },
    });

    const [{ next_seq }] = await tx.$queryRaw`
      SELECT nextval(pg_get_serial_sequence('"AuditLog"', 'sequence'))::int AS next_seq
    `;

    const sequence = Number(next_seq);
    const previousHash = lastEntry ? lastEntry.currentHash : GENESIS_HASH;
    const timestampIso = new Date().toISOString();
    const normalizedMetadata = canonicalizeJson(metadata);
    const effectiveDocIdSnapshot = documentIdSnapshot ?? documentId ?? null;

    const currentHash = computeAuditHash({
      sequence,
      actorSnapshot,
      action,
      documentIdSnapshot: effectiveDocIdSnapshot,
      documentNameSnapshot,
      metadata: normalizedMetadata,
      timestampIso,
      previousHash,
    });

    return tx.auditLog.create({
      data: {
        sequence,
        actorId,
        actorSnapshot,
        action,
        documentId,
        documentIdSnapshot: effectiveDocIdSnapshot,
        documentNameSnapshot,
        metadata: normalizedMetadata,
        timestampIso,
        previousHash,
        currentHash,
        idempotencyKey,
      },
    });
  };

  if (txClient) {
    return execute(txClient);
  }

  return defaultPrisma.$transaction(execute);
}

/**
 * Verifies the entire SHA-256 hash chain from genesis to the latest entry.
 */
export async function verifyAuditChain(prismaClient = defaultPrisma) {
  const entries = await prismaClient.auditLog.findMany({
    orderBy: { sequence: 'asc' },
  });

  let expectedPreviousHash = GENESIS_HASH;
  let brokenAtSequence = null;
  const tamperedEntryIds = [];
  const statusById = {};

  for (const entry of entries) {
    const expectedHash = computeAuditHash({
      sequence: entry.sequence,
      actorSnapshot: entry.actorSnapshot,
      action: entry.action,
      documentIdSnapshot: entry.documentIdSnapshot,
      documentNameSnapshot: entry.documentNameSnapshot,
      metadata: entry.metadata,
      timestampIso: entry.timestampIso,
      previousHash: entry.previousHash,
    });

    const linkValid = entry.previousHash === expectedPreviousHash;
    const hashValid = entry.currentHash === expectedHash;

    if (!linkValid || !hashValid) {
      tamperedEntryIds.push(entry.id);
      statusById[entry.id] = 'TAMPERED';
      if (brokenAtSequence === null) {
        brokenAtSequence = entry.sequence;
      }
    } else {
      statusById[entry.id] = 'VERIFIED';
    }

    expectedPreviousHash = entry.currentHash;
  }

  return {
    valid: tamperedEntryIds.length === 0,
    totalEntries: entries.length,
    verifiedCount: entries.length - tamperedEntryIds.length,
    tamperedCount: tamperedEntryIds.length,
    brokenAtSequence,
    tamperedEntryIds,
    statusById,
  };
}
