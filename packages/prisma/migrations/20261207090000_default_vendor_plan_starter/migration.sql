ALTER TABLE "VendorProfile" ALTER COLUMN "planSlug" SET DEFAULT 'starter';
UPDATE "VendorProfile" AS vendor
SET "planSlug" = 'starter'
WHERE NOT EXISTS (
  SELECT 1 FROM "MPesaSubscription" AS subscription
  WHERE subscription."userId" = vendor."userId"
    AND subscription."subscriptionType" = 'VENDOR'
    AND subscription."status" = 'ACTIVE'
    AND subscription."currentPeriodEnd" > CURRENT_TIMESTAMP
);
