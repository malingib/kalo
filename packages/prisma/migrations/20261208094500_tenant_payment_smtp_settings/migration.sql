ALTER TABLE "VendorProfile"
 ADD COLUMN "mpesaShortcode" TEXT,
 ADD COLUMN "mpesaShortcodeType" TEXT NOT NULL DEFAULT 'PAYBILL',
 ADD COLUMN "mpesaPasskey" TEXT,
 ADD COLUMN "smtpHost" TEXT,
 ADD COLUMN "smtpPort" INTEGER,
 ADD COLUMN "smtpUsername" TEXT,
 ADD COLUMN "smtpPassword" TEXT,
 ADD COLUMN "smtpFromEmail" TEXT,
 ADD COLUMN "smtpFromName" TEXT,
 ADD COLUMN "smtpSecure" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "PlatformSettings"
 ADD COLUMN "platformMpesaShortcode" TEXT,
 ADD COLUMN "platformMpesaShortcodeType" TEXT NOT NULL DEFAULT 'PAYBILL',
 ADD COLUMN "platformMpesaPasskey" TEXT,
 ADD COLUMN "platformSmtpHost" TEXT,
 ADD COLUMN "platformSmtpPort" INTEGER,
 ADD COLUMN "platformSmtpUsername" TEXT,
 ADD COLUMN "platformSmtpPassword" TEXT,
 ADD COLUMN "platformSmtpFromEmail" TEXT,
 ADD COLUMN "platformSmtpFromName" TEXT,
 ADD COLUMN "platformSmtpSecure" BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE "VendorProfile" p
SET "mpesaShortcode" = u."mpesaShortcode",
    "mpesaShortcodeType" = COALESCE(u."mpesaShortcodeType", 'PAYBILL'),
    "mpesaPasskey" = u."mpesaPasskey"
FROM "users" u
WHERE p."userId" = u."id" AND p."teamId" IS NULL;
