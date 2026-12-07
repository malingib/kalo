-- Vendor-scoped MobiWave WA connections and idempotency.
CREATE TABLE "WhatsAppIntegration" (
  "id" TEXT NOT NULL,
  "userId" INTEGER NOT NULL,
  "apiKeyEncrypted" TEXT NOT NULL,
  "webhookSecretEncrypted" TEXT NOT NULL,
  "webhookTokenHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WhatsAppIntegration_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WhatsAppIntegration_userId_key" ON "WhatsAppIntegration"("userId");
CREATE UNIQUE INDEX "WhatsAppIntegration_webhookTokenHash_key" ON "WhatsAppIntegration"("webhookTokenHash");
CREATE INDEX "WhatsAppIntegration_status_idx" ON "WhatsAppIntegration"("status");

ALTER TABLE "WhatsAppIntegration"
  ADD CONSTRAINT "WhatsAppIntegration_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A customer may have separate conversations with different Kalo vendors.
ALTER TABLE "WhatsAppSession" DROP CONSTRAINT IF EXISTS "WhatsAppSession_phone_key";
DROP INDEX IF EXISTS "WhatsAppSession_userId_idx";
CREATE UNIQUE INDEX "WhatsAppSession_userId_phone_key" ON "WhatsAppSession"("userId", "phone");
CREATE INDEX IF NOT EXISTS "WhatsAppSession_phone_idx" ON "WhatsAppSession"("phone");

-- Preserve legacy webhook rows (integrationId NULL) while new rows are
-- deduplicated within their owning vendor integration.
ALTER TABLE "WhatsAppWebhookEvent" ADD COLUMN "integrationId" TEXT;
DROP INDEX IF EXISTS "WhatsAppWebhookEvent_deliveryId_key";
CREATE UNIQUE INDEX "WhatsAppWebhookEvent_integrationId_deliveryId_key"
  ON "WhatsAppWebhookEvent"("integrationId", "deliveryId");
CREATE INDEX IF NOT EXISTS "WhatsAppWebhookEvent_status_updatedAt_idx"
  ON "WhatsAppWebhookEvent"("status", "updatedAt");
ALTER TABLE "WhatsAppWebhookEvent"
  ADD CONSTRAINT "WhatsAppWebhookEvent_integrationId_fkey"
  FOREIGN KEY ("integrationId") REFERENCES "WhatsAppIntegration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
