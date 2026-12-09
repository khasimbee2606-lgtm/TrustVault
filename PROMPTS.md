# Development Prompt & Engineering Decision Log

## 2026-12-07 — Initial Architecture, Security Implementation & Verification

### Prompt Summary
Built **TrustVault**, a secure cloud document management system using React, Vite, Tailwind CSS (emerald green and white palette), Express.js, PostgreSQL, and Prisma ORM with private file storage, immediate revocation, `VIEW`/`DOWNLOAD` permission enforcement, and a SHA-256 hash-chained append-only audit ledger.

### Issues Encountered & Corrections Made

1. **Prisma `SetNull` Reference Syntax**
   - *Issue:* Initial Prisma schema draft wrote `onDelete: Set Null` (with a space), causing `prisma migrate dev` validation error `P1012`.
   - *Correction:* Updated foreign key attributes in [schema.prisma](file:///c:/Users/bajis/Desktop/TrustVault/backend/prisma/schema.prisma) to `onDelete: SetNull`.

2. **Append-Only Database Trigger vs. Permanent Document Deletion (`ON DELETE SET NULL`)**
   - *Issue:* A naive `BEFORE UPDATE OR DELETE` trigger on `"AuditLog"` that blocks *all* updates prevents PostgreSQL from executing `ON DELETE SET NULL` on `AuditLog.documentId` when a `Document` is permanently deleted, and mutating `documentId` inside the hash payload would invalidate historical hash chain verification.
   - *Correction:*
     - Stored immutable `documentIdSnapshot` and `documentNameSnapshot` columns in `AuditLog` and computed the SHA-256 hash over those immutable snapshots rather than nullable FK pointers.
     - Updated `prevent_audit_log_mutation()` in [migration.sql](file:///c:/Users/bajis/Desktop/TrustVault/backend/prisma/migrations/20261207152936_init/migration.sql) to block all `DELETE` statements and all `UPDATE` statements except FK cascade nullification when the referenced `Document` or `User` row no longer exists and all immutable columns remain unchanged.
     - Verified both DB-level mutation rejection and permanent deletion hash-chain preservation in tests #9 and #10 of [security.test.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/tests/security.test.js).

3. **Windows PowerShell Execution Policy for `npm`**
   - *Issue:* Running `npm` directly in Windows PowerShell 5.1 failed because `npm.ps1` is blocked by execution policy.
   - *Correction:* Executed commands via `npm.cmd` and `npx.cmd` in the build/test environment, while keeping standard `npm` commands in project documentation.

### Relevant Git Commits
- `cc7f147` — `feat(backend): implement Express API, PostgreSQL Prisma schema, private storage, and SHA-256 audit ledger`
- `d5cdd14` — `feat(frontend): build emerald green TrustVault React UI with drive, sharing, and audit pages`

## 2026-12-07 (Part 2) — Media Support, Grant Access Fixes, Dev Seed Accounts & Animations

### Improvements Implemented
- **Image & Video Support:** Added MIME normalization (`JPG/JPEG`, `PNG`, `GIF`, `WEBP`, `MP4`, `WEBM`, `MOV`, `PDF`, `Word`, `Excel`, `PowerPoint`), authorized HTTP `206 Partial Content` Range streaming in [documents.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/src/routes/documents.js), authorized grid thumbnails in [MediaThumbnail.jsx](file:///c:/Users/bajis/Desktop/TrustVault/frontend/src/components/MediaThumbnail.jsx), and zoom/fit-to-screen + HTML5 `<video>` controls in [PreviewModal.jsx](file:///c:/Users/bajis/Desktop/TrustVault/frontend/src/components/PreviewModal.jsx).
- **Grant Access Fixes:** Fixed search/selection ergonomics (`1+` char search, exact-email auto-resolve, clear loading/error/toast feedback), enforced duplicate share prevention (`409 Conflict`), and added owner-only permission updates (`PATCH /api/documents/:id/share/:targetUserId`) in [ShareModal.jsx](file:///c:/Users/bajis/Desktop/TrustVault/frontend/src/components/ShareModal.jsx) and [documents.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/src/routes/documents.js).
- **Development-Only Test Accounts:** Added hashed dev seeding (`owner@trustvault.test`, `user1@trustvault.test`, `user2@trustvault.test`) guarded against production in [seedDevAccounts.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/src/services/seedDevAccounts.js).
- **Animations:** Added `prefers-reduced-motion`-aware CSS transitions, animated dashboard counters, collapsible sidebar transitions, and real `XMLHttpRequest` upload progress tracking.

## 2026-12-09 — Email-Based Sharing, Pending Invitations, Persistence Isolation & Yellow Redesign

### Root Causes & Fixes
- **Grant Access & Unregistered Email Invitations:** Added `PendingInvitation` model in [schema.prisma](file:///c:/Users/bajis/Desktop/TrustVault/backend/prisma/schema.prisma) and updated `POST /api/documents/:id/share` in [documents.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/src/routes/documents.js) and [ShareModal.jsx](file:///c:/Users/bajis/Desktop/TrustVault/frontend/src/components/ShareModal.jsx) to accept email addresses directly, auto-claim pending invitations on registration in [auth.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/src/routes/auth.js), and support updating/revoking active shares and pending invitations.
- **Data Persistence Across Restarts/Tests:** Isolated automated tests onto `trustvault_test` and `./storage/uploads_test` via [setupTestDb.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/tests/setupTestDb.js) so running tests never clears development user data, and included `storageUsed` on login/register responses.
- **Simplified Landing Page & Yellow Theme:** Removed technical jargon from [LandingPage.jsx](file:///c:/Users/bajis/Desktop/TrustVault/frontend/src/pages/LandingPage.jsx) (`"Your Files. Your Control."`) and converted the entire UI palette to the `#EAB308` / `#A16207` / `#FEF9C3` / `#FFFEF5` yellow theme, including an upgraded avatar profile card in [SettingsPage.jsx](file:///c:/Users/bajis/Desktop/TrustVault/frontend/src/pages/SettingsPage.jsx).

## 2026-12-09 (Part 2) — Universal Email Invitations, SMTP & Stronger Yellow UI

### Changes Implemented
- **Universal Email Sharing & Invitation Lifecycle:** Extended `PendingInvitation` in [schema.prisma](file:///c:/Users/bajis/Desktop/TrustVault/backend/prisma/schema.prisma) and [migration.sql](file:///c:/Users/bajis/Desktop/TrustVault/backend/prisma/migrations/20261209155100_universal_email_invitations/migration.sql) with `InvitationStatus` (`PENDING`, `ACCEPTED`, `REVOKED`), `tokenHash`, `expiresAt`, `acceptedAt`, `acceptedById`, and `revokedAt`.
- **Optional SMTP & Secure Invitation Acceptance:** Added [emailService.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/src/services/emailService.js), [invitationService.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/src/services/invitationService.js), [invitations.js](file:///c:/Users/bajis/Desktop/TrustVault/backend/src/routes/invitations.js), and [InvitePage.jsx](file:///c:/Users/bajis/Desktop/TrustVault/frontend/src/pages/InvitePage.jsx) enforcing authenticated email verification, single-use tokens, and immediate revocation.
- **Stronger Warm Yellow & Cream Theme:** Updated the entire frontend to `#FFF4B8` main background, `#FFF8D6` dashboard canvas, `#FACC15` sidebar, `#EAB308` primary buttons, `#A16207` dark yellow accents, `#FFFDF2` cream cards, `#FEF08A` hovers, and `#FDE68A` borders.
