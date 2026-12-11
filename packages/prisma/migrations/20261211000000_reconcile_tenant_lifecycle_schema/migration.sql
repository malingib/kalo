-- Reconcile tenant lifecycle and organization-domain models with production.
-- The production branch was missing these objects while the Prisma schema
-- already exposed them to Membership/Team queries.

CREATE TYPE "TenantLifecycleStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'ARCHIVED');
CREATE TYPE "OrganizationDomainStatus" AS ENUM (
  'PENDING_VERIFICATION',
  'VERIFIED',
  'ACTIVE',
  'FAILED',
  'REMOVED'
);

ALTER TABLE "Team"
  ADD COLUMN "tenantLifecycleStatus" "TenantLifecycleStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "tenantSuspendedAt" TIMESTAMP(3),
  ADD COLUMN "tenantSuspendedBy" INTEGER,
  ADD COLUMN "tenantSuspensionReason" TEXT,
  ADD COLUMN "tenantArchivedAt" TIMESTAMP(3),
  ADD COLUMN "tenantArchivedBy" INTEGER,
  ADD COLUMN "tenantRestoredAt" TIMESTAMP(3),
  ADD COLUMN "tenantRestoredBy" INTEGER;

CREATE TABLE "TenantLifecycleAudit" (
  "id" TEXT NOT NULL DEFAULT gen_random_uuid()::text,
  "teamId" INTEGER NOT NULL,
  "fromStatus" "TenantLifecycleStatus",
  "toStatus" "TenantLifecycleStatus" NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT,
  "actorUserId" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantLifecycleAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TenantLifecycleAudit_teamId_createdAt_idx"
  ON "TenantLifecycleAudit"("teamId", "createdAt");
CREATE INDEX "TenantLifecycleAudit_actorUserId_createdAt_idx"
  ON "TenantLifecycleAudit"("actorUserId", "createdAt");

ALTER TABLE "TenantLifecycleAudit"
  ADD CONSTRAINT "TenantLifecycleAudit_teamId_fkey"
  FOREIGN KEY ("teamId") REFERENCES "Team"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "OrganizationDomain" (
  "id" TEXT NOT NULL,
  "teamId" INTEGER NOT NULL,
  "domain" TEXT NOT NULL,
  "status" "OrganizationDomainStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "verificationTokenHash" TEXT NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "activatedAt" TIMESTAMP(3),
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OrganizationDomain_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "OrganizationDomain_domain_key"
  ON "OrganizationDomain"("domain");
CREATE INDEX "OrganizationDomain_teamId_status_idx"
  ON "OrganizationDomain"("teamId", "status");
CREATE INDEX "OrganizationDomain_teamId_isPrimary_idx"
  ON "OrganizationDomain"("teamId", "isPrimary");

ALTER TABLE "OrganizationDomain"
  ADD CONSTRAINT "OrganizationDomain_teamId_fkey"
  FOREIGN KEY ("teamId") REFERENCES "Team"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
