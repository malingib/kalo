-- Reject booking inserts for suspended or archived organisations even if a caller bypasses the application API.
CREATE OR REPLACE FUNCTION "enforce_active_tenant_booking_write"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  tenant_id INTEGER;
  lifecycle_status "TenantLifecycleStatus";
BEGIN
  IF NEW."eventTypeId" IS NOT NULL THEN
    SELECT CASE WHEN workspace."isOrganization" THEN workspace."id" ELSE workspace."parentId" END
      INTO tenant_id
    FROM "EventType" event_type
    LEFT JOIN "Team" workspace ON workspace."id" = event_type."teamId"
    WHERE event_type."id" = NEW."eventTypeId";

    IF tenant_id IS NULL THEN
      SELECT COALESCE(
        owner."organizationId",
        (SELECT profile."organizationId"
         FROM "Profile" profile
         WHERE profile."userId" = event_type."userId"
           AND profile."organizationId" IS NOT NULL
         LIMIT 1)
      ) INTO tenant_id
      FROM "EventType" event_type
      LEFT JOIN "users" owner ON owner."id" = event_type."userId"
      WHERE event_type."id" = NEW."eventTypeId";
    END IF;
  ELSIF NEW."userId" IS NOT NULL THEN
    SELECT "organizationId" INTO tenant_id
    FROM "users"
    WHERE "id" = NEW."userId";
  END IF;

  IF tenant_id IS NOT NULL THEN
    SELECT "tenantLifecycleStatus" INTO lifecycle_status
    FROM "Team"
    WHERE "id" = tenant_id AND "isOrganization" = TRUE;

    IF lifecycle_status IS DISTINCT FROM 'ACTIVE'::"TenantLifecycleStatus" THEN
      RAISE EXCEPTION 'Bookings are disabled for this organisation'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "Booking_enforce_active_tenant_insert"
BEFORE INSERT ON "Booking"
FOR EACH ROW
EXECUTE FUNCTION "enforce_active_tenant_booking_write"();
