-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'REVOKED');

-- DropIndex
DROP INDEX "PendingInvitation_documentId_email_key";

-- AlterTable
ALTER TABLE "PendingInvitation" ADD COLUMN     "acceptedAt" TIMESTAMP(3),
ADD COLUMN     "acceptedById" TEXT,
ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "revokedAt" TIMESTAMP(3),
ADD COLUMN     "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "tokenHash" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "PendingInvitation_tokenHash_key" ON "PendingInvitation"("tokenHash");

-- CreateIndex
CREATE INDEX "PendingInvitation_documentId_email_status_idx" ON "PendingInvitation"("documentId", "email", "status");
