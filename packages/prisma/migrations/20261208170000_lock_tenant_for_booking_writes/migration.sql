-- Resolve the exact profile attached to a user event type and serialize
-- booking inserts against lifecycle transitions. This closes both the
-- multi-organisation profile ambiguity and the check/insert race.
CREATE OR REPLACE FUNCTION "enforce_active_tenant_booking_write"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  tenant_id INTEGER;
  lifecycle_status "TenantLifecycleStatus";
BEGIN
  IF NEW."eventTypeId" IS NOT NULL THEN
    SELECT
      CASE
        WHEN workspace."isOrganization" THEN workspace."id"
        ELSE workspace."parentId"
      END,
      COALESCE(event_profile."organizationId", owner."organizationId")
    INTO tenant_id, tenant_id
    FROM "EventType" event_type
    LEFT JOIN "Team" workspace ON workspace."id" = event_type."teamId"
    LEFT JOIN "Profile" event_profile ON event_profile."id" = event_type."profileId"
    LEFT JOIN "users" owner ON owner."id" = event_type."userId"
    WHERE event_type."id" = NEW."eventTypeId";

    IF tenant_id IS NULL AND NEW."userId" IS NOT NULL THEN
      SELECT "organizationId" INTO tenant_id
      FROM "users"
      WHERE "id" = NEW."userId";
    END IF;
  ELSIF NEW."userId" IS NOT NULL THEN
    SELECT "organizationId" INTO tenant_id
    FROM "users"
    WHERE "id" = NEW."userId";
  END IF;

  IF tenant_id IS NOT NULL THEN
    SELECT "tenantLifecycleStatus" INTO lifecycle_status
    FROM "Team"
    WHERE "id" = tenant_id AND "isOrganization" = TRUE
    FOR SHARE;

    IF lifecycle_status IS DISTINCT FROM 'ACTIVE'::"TenantLifecycleStatus" THEN
      RAISE EXCEPTION 'Bookings are disabled for this organisation'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
