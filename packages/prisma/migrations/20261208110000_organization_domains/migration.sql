CREATE TYPE "OrganizationDomainStatus" AS ENUM (
  'PENDING_VERIFICATION',
  'VERIFIED',
  'ACTIVE',
  'FAILED',
  'REMOVED'
);

CREATE TABLE "OrganizationDomain" (
  "id" TEXT NOT NULL,
  "teamId" INTEGER NOT NULL,
  "domain" TEXT NOT NULL,
  "status" "OrganizationDomainStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "verificationTokenHash" TEXT NOT NULL,
  "verifiedAt" TIMESTAMP(3),
  "activatedAt" TIMESTAMP(3),
  "isPrimary" BOOLEAN NOT NULL DEFAULT FALSE,
  "lastError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OrganizationDomain_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OrganizationDomain_teamId_fkey"
    FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "OrganizationDomain_domain_key" ON "OrganizationDomain"("domain");
CREATE INDEX "OrganizationDomain_teamId_status_idx" ON "OrganizationDomain"("teamId", "status");
CREATE INDEX "OrganizationDomain_teamId_isPrimary_idx" ON "OrganizationDomain"("teamId", "isPrimary");
