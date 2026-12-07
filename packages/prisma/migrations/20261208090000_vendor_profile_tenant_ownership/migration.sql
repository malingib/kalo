-- Introduce organisation-owned vendor profiles without breaking legacy user-owned records.
-- Only auto-assign profiles when a user belongs to an organisation and that organisation
-- has exactly one vendor profile. Ambiguous organisations remain unassigned for review.
ALTER TABLE "VendorProfile"
  ADD COLUMN IF NOT EXISTS "teamId" INTEGER;

CREATE UNIQUE INDEX IF NOT EXISTS "VendorProfile_teamId_key"
  ON "VendorProfile"("teamId");

DO $$
BEGIN
  ALTER TABLE "VendorProfile"
    ADD CONSTRAINT "VendorProfile_teamId_fkey"
    FOREIGN KEY ("teamId") REFERENCES "Team"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;

WITH eligible_organisations AS (
  SELECT u."organizationId" AS "teamId", COUNT(vp."id") AS profile_count
  FROM "VendorProfile" vp
  JOIN "users" u ON u."id" = vp."userId"
  JOIN "Team" t ON t."id" = u."organizationId" AND t."isOrganization" = TRUE
  WHERE u."organizationId" IS NOT NULL
  GROUP BY u."organizationId"
  HAVING COUNT(vp."id") = 1
)
UPDATE "VendorProfile" vp
SET "teamId" = eligible."teamId"
FROM "users" u, eligible_organisations eligible
WHERE u."id" = vp."userId"
  AND u."organizationId" = eligible."teamId"
  AND vp."teamId" IS NULL;

-- Deliberately do not merge multiple profiles or invent organisation ownership.
-- Unassigned legacy profiles continue to resolve through userId until explicitly migrated.
