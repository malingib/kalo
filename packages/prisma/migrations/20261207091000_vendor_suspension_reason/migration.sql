ALTER TABLE "VendorProfile" ADD COLUMN "suspensionReason" TEXT;
UPDATE "VendorProfile" SET "suspensionReason" = 'ADMIN' WHERE "isActive" = false;
