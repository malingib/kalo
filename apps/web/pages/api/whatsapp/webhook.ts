import crypto from "node:crypto";
import process from "node:process";
import prisma from "@kalo/prisma";
import { whatsAppWebhookService } from "@kalo/features/whatsapp-bot/src/webhookService";
import type { NextApiRequest, NextApiResponse } from "next";
import getRawBody from "raw-body";
import { decryptIntegrationSecret } from "@kalo/features/whatsapp-bot/src/integrationCredentials";
import { getVendorPlan } from "@kalo/features/vendor/planEntitlements";

export const config = { api: { bodyParser: false } };

type MobiWaveInboundEvent = {
  id?: unknown;
  type?: unknown;
  created_at?: unknown;
  data?: {
    message_id?: unknown;
    conversation_id?: unknown;
    contact?: {
      id?: unknown;
      phone_e164?: unknown;
      display_name?: unknown;
      profile_name?: unknown;
    };
    message?: {
      type?: unknown;
      text?: unknown;
      timestamp?: unknown;
    };
  };
};

function verifyMobiWaveSignature(rawBody: Buffer, signature: string, secret: string): boolean {
  const supplied = signature.startsWith("sha256=") ? signature.slice(7) : "";
  if (!/^[0-9a-f]{64}$/i.test(supplied)) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest();
  const actual = Buffer.from(supplied, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function sendText(to: string, body: string, deliveryId: string, apiKey: string): Promise<void> {
  const endpoint = process.env.MOBIWAVE_WA_MESSAGES_URL || "https://wap.mobiwave.co.ke/api/v1/messages";

  return fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `kalo-wa-${deliveryId}`,
    },
    body: JSON.stringify({ to, type: "text", text: { body } }),
    signal: AbortSignal.timeout(20_000),
  }).then(async (response) => {
    if (!response.ok) {
      const result = await response.json().catch(() => null) as { error?: { message?: string }; message?: string } | null;
      throw new Error(result?.error?.message ?? result?.message ?? `MobiWave WA API returned HTTP ${response.status}`);
    }
  });
}

function isUniqueConflict(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002");
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ message: "Method Not Allowed" });

  const token = typeof req.query.token === "string" ? req.query.token : "";
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) {
    return res.status(404).json({ message: "Webhook endpoint not found" });
  }

  const webhookTokenHash = crypto.createHash("sha256").update(token).digest("hex");
  let integration: {
    id: string;
    userId: number;
    apiKeyEncrypted: string;
    webhookSecretEncrypted: string;
    status: string;
  } | null;
  try {
    integration = await prisma.whatsAppIntegration.findUnique({
      where: { webhookTokenHash },
      select: { id: true, userId: true, apiKeyEncrypted: true, webhookSecretEncrypted: true, status: true },
    });
  } catch (error) {
    console.error("Could not resolve MobiWave WA integration.", error);
    return res.status(503).json({ message: "Webhook integration could not be verified" });
  }
  if (!integration || integration.status !== "ACTIVE") {
    return res.status(404).json({ message: "Webhook endpoint not found" });
  }

  const vendorProfile = await prisma.vendorProfile.findUnique({
    where: { userId: integration.userId },
    select: { isApproved: true, isActive: true, whatsappEnabled: true, planSlug: true },
  });
  if (!vendorProfile || !vendorProfile.isApproved || !vendorProfile.isActive || !vendorProfile.whatsappEnabled || !getVendorPlan(vendorProfile.planSlug).whatsappAutomation) {
    return res.status(200).json({ status: "automation_disabled" });
  }

  let secret: string;
  let apiKey: string;
  try {
    secret = decryptIntegrationSecret(integration.webhookSecretEncrypted);
    apiKey = decryptIntegrationSecret(integration.apiKeyEncrypted);
    if (!secret || !apiKey) throw new Error("Integration credentials are empty");
  } catch (error) {
    console.error("MobiWave WA integration credentials could not be decrypted.", error);
    return res.status(503).json({ message: "Webhook integration credentials are unavailable" });
  }

  let rawBody: Buffer;
  try {
    rawBody = await getRawBody(req, { limit: "128kb" });
  } catch {
    return res.status(413).json({ message: "Webhook body is invalid or too large" });
  }

  const signature = req.headers["x-mobiwave-signature"];
  if (
    typeof signature !== "string" ||
    !verifyMobiWaveSignature(rawBody, signature, secret)
  ) {
    return res.status(401).json({ message: "Invalid MobiWave webhook signature" });
  }

  let event: MobiWaveInboundEvent;
  try {
    event = JSON.parse(rawBody.toString("utf8")) as MobiWaveInboundEvent;
  } catch {
    return res.status(400).json({ message: "Invalid JSON body" });
  }

  if (event.type !== "message.inbound") {
    return res.status(200).json({ status: "ignored" });
  }

  const deliveryHeader = req.headers["x-mobiwave-delivery"];
  const deliveryId = typeof deliveryHeader === "string" ? deliveryHeader : "";
  if (
    !deliveryId ||
    deliveryId.length > 128 ||
    typeof event.id !== "string" ||
    event.id !== deliveryId
  ) {
    return res.status(400).json({ message: "A matching MobiWave delivery ID is required" });
  }

  const from = event.data?.contact?.phone_e164;
  const message = event.data?.message;
  const body = message?.text;
  if (message?.type !== "text" || typeof from !== "string" || !/^\+[1-9]\d{7,14}$/.test(from) || typeof body !== "string" || !body.trim()) {
    return res.status(200).json({ status: "ignored" });
  }

  let claimed = false;
  let webhookEventId: string | null = null;
  let replyText: string | null = null;
  try {
    const createdEvent = await prisma.whatsAppWebhookEvent.create({
      data: { integrationId: integration.id, deliveryId, eventType: "message.inbound", status: "PROCESSING" },
      select: { id: true },
    });
    webhookEventId = createdEvent.id;
    claimed = true;
  } catch (error) {
    if (!isUniqueConflict(error)) {
      console.error("Could not persist MobiWave WA webhook event.", error);
      return res.status(503).json({ message: "Webhook event could not be recorded" });
    }

    const existing = await prisma.whatsAppWebhookEvent.findFirst({
      where: { integrationId: integration.id, deliveryId },
    });
    if (!existing) return res.status(503).json({ message: "Webhook event state could not be verified" });
    if (existing.status === "COMPLETED") return res.status(200).json({ status: "duplicate" });

    const savedReply = typeof existing.replyText === "string" ? existing.replyText : null;
    if (!savedReply) {
      // The bot state machine can create a booking or trigger an M-Pesa STK
      // Push before it returns a reply. If the process died in that window,
      // replaying the inbound event could duplicate those external side effects.
      // Only replies persisted before the outbound send are safe to replay.
      const staleBefore = new Date(Date.now() - 2 * 60 * 1000);
      const isStaleProcessing =
        existing.status === "PROCESSING" &&
        existing.updatedAt instanceof Date &&
        existing.updatedAt < staleBefore;
      if (existing.status === "PROCESSING" && !isStaleProcessing) {
        // Keep the provider retry active. If the original request crashes, a
        // later delivery can detect the stale claim and move it to reconciliation.
        return res.status(503).json({ status: "processing", message: "Retry this delivery ID shortly" });
      }
      if (existing.status !== "RECONCILIATION_REQUIRED") {
        await prisma.whatsAppWebhookEvent.updateMany({
          where: { id: existing.id, integrationId: integration.id, status: existing.status },
          data: {
            status: "RECONCILIATION_REQUIRED",
            lastError: "Processing ended before a reply was persisted; automatic replay is disabled to prevent duplicate booking or payment side effects.",
          },
        });
      }
      return res.status(202).json({ status: "reconciliation_required" });
    }

    const retryClaim = await prisma.whatsAppWebhookEvent.updateMany({
      where: { id: existing.id, integrationId: integration.id, status: existing.status },
      data: { status: "REPLY_READY", lastError: null },
    });
    if (retryClaim.count !== 1) return res.status(202).json({ status: "processing" });
    replyText = savedReply;
    webhookEventId = existing.id;
    claimed = true;
  }

  if (!claimed) return res.status(202).json({ status: "processing" });

  try {
    let result: Awaited<ReturnType<typeof whatsAppWebhookService.handleMessage>> | null = null;
    if (!replyText) {
      result = await whatsAppWebhookService.handleMessage({ from, body, vendorUserId: integration.userId });
      replyText = result.replyText;
      // Persist the exact reply before sending. A retry after a provider timeout
      // must resend this same payload, not run the booking state machine twice.
      await prisma.whatsAppWebhookEvent.update({
        where: { id: webhookEventId! },
        data: { status: "REPLY_READY", replyText, lastError: null },
      });
    }

    await sendText(from, replyText, deliveryId, apiKey);
    await prisma.whatsAppWebhookEvent.update({
      where: { id: webhookEventId! },
      data: { status: "COMPLETED", replyText: null, lastError: null, processedAt: new Date() },
    });
    return res.status(200).json({
      status: "processed",
      ...(result ? { state: result.state, stkPushTriggered: result.stkPushTriggered } : { replayed: true }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown webhook processing error";
    await prisma.whatsAppWebhookEvent.update({
      where: { id: webhookEventId! },
      data: { status: "FAILED", lastError: message.slice(0, 500) },
    }).catch((persistError) => {
      console.error("Could not persist failed MobiWave WA webhook state.", persistError);
    });
    console.error("MobiWave WA webhook processing failed.", error);
    return res.status(503).json({ message: "Message processing failed; retry with the same delivery ID" });
  }
}
