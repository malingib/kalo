-- Tenant lifecycle state is stored on Team because Kalo organizations and
-- workspaces are represented by the existing Team model.
DO $migration$
BEGIN
  CREATE TYPE "TenantLifecycleStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN
  NULL;
END
$migration$;

ALTER TABLE "Team"
  ADD COLUMN IF NOT EXISTS "tenantLifecycleStatus" "TenantLifecycleStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS "tenantSuspendedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "tenantSuspendedBy" INTEGER,
  ADD COLUMN IF NOT EXISTS "tenantSuspensionReason" TEXT,
  ADD COLUMN IF NOT EXISTS "tenantArchivedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "tenantArchivedBy" INTEGER,
  ADD COLUMN IF NOT EXISTS "tenantRestoredAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "tenantRestoredBy" INTEGER;

CREATE TABLE IF NOT EXISTS "TenantLifecycleAudit" (
  "id" TEXT NOT NULL,
  "teamId" INTEGER NOT NULL,
  "fromStatus" "TenantLifecycleStatus",
  "toStatus" "TenantLifecycleStatus" NOT NULL,
  "action" TEXT NOT NULL,
  "reason" TEXT,
  "actorUserId" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TenantLifecycleAudit_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TenantLifecycleAudit_teamId_fkey"
    FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "TenantLifecycleAudit_teamId_createdAt_idx"
  ON "TenantLifecycleAudit"("teamId", "createdAt");
CREATE INDEX IF NOT EXISTS "TenantLifecycleAudit_actorUserId_createdAt_idx"
  ON "TenantLifecycleAudit"("actorUserId", "createdAt");

-- Audit every lifecycle transition at the database boundary. Application
-- mutations must set these transaction-local values before updating Team.
CREATE OR REPLACE FUNCTION "audit_tenant_lifecycle_transition"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  actor_id INTEGER;
  transition_reason TEXT;
  transition_action TEXT;
BEGIN
  IF NEW."tenantLifecycleStatus" IS DISTINCT FROM OLD."tenantLifecycleStatus" THEN
    actor_id := NULLIF(current_setting('app.tenant_actor_user_id', true), '')::INTEGER;
    transition_reason := NULLIF(current_setting('app.tenant_lifecycle_reason', true), '');

    IF actor_id IS NULL THEN
      RAISE EXCEPTION 'Tenant lifecycle transitions require an authenticated actor'
        USING ERRCODE = '42501';
    END IF;

    transition_action := CASE NEW."tenantLifecycleStatus"
      WHEN 'SUSPENDED' THEN 'SUSPEND'
      WHEN 'ARCHIVED' THEN 'ARCHIVE'
      WHEN 'ACTIVE' THEN CASE OLD."tenantLifecycleStatus"
        WHEN 'ARCHIVED' THEN 'RESTORE'
        WHEN 'SUSPENDED' THEN 'RESTORE'
        ELSE 'ACTIVATE'
      END
    END;

    INSERT INTO "TenantLifecycleAudit"
      ("id", "teamId", "fromStatus", "toStatus", "action", "reason", "actorUserId")
    VALUES
      (gen_random_uuid()::TEXT, NEW."id", OLD."tenantLifecycleStatus",
       NEW."tenantLifecycleStatus", transition_action, transition_reason, actor_id);
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "Team_tenant_lifecycle_audit" ON "Team";
CREATE TRIGGER "Team_tenant_lifecycle_audit"
AFTER UPDATE OF "tenantLifecycleStatus" ON "Team"
FOR EACH ROW
EXECUTE FUNCTION "audit_tenant_lifecycle_transition"();

-- Prevent destructive deletion of a tenant that has entered the lifecycle.
CREATE OR REPLACE FUNCTION "prevent_tenant_hard_delete"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD."isOrganization" = TRUE THEN
    RAISE EXCEPTION 'Organizations must be soft-archived; hard deletion is disabled'
      USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS "Team_prevent_lifecycle_hard_delete" ON "Team";
CREATE TRIGGER "Team_prevent_lifecycle_hard_delete"
BEFORE DELETE ON "Team"
FOR EACH ROW
EXECUTE FUNCTION "prevent_tenant_hard_delete"();
