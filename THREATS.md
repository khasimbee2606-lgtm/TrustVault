# TrustVault Threat Model & Security Controls

This document details the primary security threats addressed by TrustVault, concrete attack scenarios, implemented mitigations, and the automated tests in [security.test.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/tests/security.test.js) that verify each control.

## Security Guarantees Overview

| Threat ID | Threat Category | Control / Mitigation | Automated Test |
| --- | --- | --- | --- |
| T1 | Unauthorized Document Access | Live session + PostgreSQL ownership/permission verification on every request | Test #1 |
| T2 | Insecure Direct Object Reference (IDOR) | Backend authorization keyed by authenticated `req.user.id` and DB `ownerId`/`DocumentPermission` | Test #2 |
| T3 | Privilege Escalation (`VIEW` -> `DOWNLOAD`) | Explicit `requiredLevel: 'DOWNLOAD'` check on `/download` endpoint; `VIEW` rejected with `403` | Test #3, #4 |
| T4 | Stale Access After Revocation | Immediate PostgreSQL row deletion; zero cached permissions or long-lived signed URLs | Test #5, #8 |
| T5 | Unauthorized Sharing / Deletion | `OWNER`-only authorization on share, revoke, rename, and delete endpoints | Test #6, #7 |
| T6 | Static File Exposure / Path Traversal | Private `UPLOAD_DIR` with UUID storage keys, `path.basename`/`path.resolve` guard, no `express.static` | Implementation + #1 |
| T7 | Audit Log Tampering / Deletion | Append-only API block (`403`), PostgreSQL `BEFORE UPDATE OR DELETE` trigger, SHA-256 hash chaining | Test #9, #10 |
| T8 | Duplicate Audit Entries on Retries | Transaction-scoped PostgreSQL advisory lock + unique `idempotencyKey` deduplication | Test #10 |

---

## Detailed Threat Scenarios

### T1 & T2: Unauthorized Access & IDOR (`G1`)
- **Attack Scenario:** User B guesses, enumerates, or swaps a document UUID in `/api/documents/:id`, `/preview`, or `/download` to read User A's confidential files.
- **Prevention:** `requireAuth` resolves the user solely from an HMAC-hashed HTTP-only cookie stored in PostgreSQL `Session`. `authorizeDocumentAccess()` queries `Document` and `DocumentPermission` for `(documentId, req.user.id)` on every request.
- **Verified By:** Tests `1` and `2` in [security.test.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/tests/security.test.js).

### T3: Permission Bypass (`VIEW` Attempting `DOWNLOAD`) (`G3`)
- **Attack Scenario:** A collaborator granted `VIEW` permission hides or bypasses frontend UI restrictions and calls `GET /api/documents/:id/download` directly.
- **Prevention:** `/api/documents/:id/download` calls `authorizeDocumentAccess({ requiredLevel: 'DOWNLOAD' })`, which explicitly rejects `VIEW` permissions with `403 Forbidden`. Preview responses set `Content-Disposition: inline`, `Cache-Control: no-store`, and `X-Content-Type-Options: nosniff`.
- **Verified By:** Tests `3` and `4`.

### T4: Stale Links / Delayed Revocation (`G2`)
- **Attack Scenario:** A collaborator saves a previously working preview or download URL (or replays an active session) after the owner revokes access.
- **Prevention:** Revocation (`DELETE /api/documents/:id/share/:targetUserId`) deletes the `DocumentPermission` row inside a database transaction. TrustVault never issues long-lived pre-signed file URLs or permission-bearing JWTs; every file byte stream re-verifies PostgreSQL state.
- **Verified By:** Tests `5` and `8`.

### T5: Non-Owner Administrative Actions (`G4`)
- **Attack Scenario:** A collaborator with `DOWNLOAD` permission attempts to re-share the document with a third party, revoke permissions, rename, or delete the file.
- **Prevention:** Share, permission-listing, revoke, rename, restore, and delete routes enforce `requiredLevel: 'OWNER'`, checking `doc.ownerId === req.user.id`.
- **Verified By:** Tests `6` and `7`.

### T7 & T8: Audit Log Forgery, Deletion, and Retry Duplication (`G5`)
- **Attack Scenario:**
  1. An attacker calls `PUT`/`PATCH`/`DELETE /api/audit-logs/:id` to erase evidence of unauthorized access.
  2. A rogue insider alters an `AuditLog` row directly in SQL.
  3. Network retries trigger duplicate audit entries for a single action.
- **Prevention:**
  1. `/api/audit-logs*` rejects all non-`GET` methods with `403 Forbidden`.
  2. PostgreSQL trigger `audit_log_append_only_trigger` (`prevent_audit_log_mutation()`) raises an exception on `DELETE` and blocks any `UPDATE` (permitting only system `ON DELETE SET NULL` of `documentId`/`actorId` when the referenced parent row no longer exists, while keeping immutable snapshot fields untouched).
  3. Each entry is linked via `previousHash` -> `currentHash` using SHA-256 over canonicalized JSON and serialized with `pg_advisory_xact_lock`. `verifyAuditChain()` recomputes and validates every hash from genesis.
  4. `idempotencyKey` prevents duplicate entries on retried requests.
- **Verified By:** Tests `9` and `10`.
