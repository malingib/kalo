-- Add tenant ownership to inventory and receipts while retaining legacy vendorUserId anchors.
ALTER TABLE "InventoryItem" ADD COLUMN "teamId" INTEGER;
ALTER TABLE "Receipt" ADD COLUMN "teamId" INTEGER;

-- Backfill only from the explicit canonical VendorProfile organisation mapping.
UPDATE "InventoryItem" AS item
SET "teamId" = profile."teamId"
FROM "VendorProfile" AS profile
WHERE item."vendorUserId" = profile."userId"
  AND profile."teamId" IS NOT NULL;

UPDATE "Receipt" AS receipt
SET "teamId" = profile."teamId"
FROM "VendorProfile" AS profile
WHERE receipt."vendorUserId" = profile."userId"
  AND profile."teamId" IS NOT NULL;

ALTER TABLE "InventoryItem" ADD CONSTRAINT "InventoryItem_teamId_fkey"
  FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Receipt" ADD CONSTRAINT "Receipt_teamId_fkey"
  FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "InventoryItem_teamId_idx" ON "InventoryItem"("teamId");
CREATE INDEX "Receipt_teamId_idx" ON "Receipt"("teamId");
