CREATE TABLE "WhatsAppWebhookEvent" (
  "id" TEXT NOT NULL,
  "deliveryId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PROCESSING',
  "replyText" TEXT,
  "lastError" TEXT,
  "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "WhatsAppWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WhatsAppWebhookEvent_deliveryId_key"
  ON "WhatsAppWebhookEvent"("deliveryId");

CREATE INDEX "WhatsAppWebhookEvent_status_updatedAt_idx"
  ON "WhatsAppWebhookEvent"("status", "updatedAt");
