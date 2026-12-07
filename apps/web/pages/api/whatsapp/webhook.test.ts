import crypto from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetRawBody, mockHandleMessage, mockPrisma } = vi.hoisted(() => ({
  mockGetRawBody: vi.fn(),
  mockHandleMessage: vi.fn(),
  mockPrisma: {
    whatsAppIntegration: { findUnique: vi.fn() },
    vendorProfile: { findUnique: vi.fn() },
    whatsAppWebhookEvent: {
      create: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("raw-body", () => ({ default: mockGetRawBody }));
vi.mock("@kalo/prisma", () => ({ default: mockPrisma, prisma: mockPrisma }));
vi.mock("@kalo/features/whatsapp-bot/src/webhookService", () => ({
  whatsAppWebhookService: { handleMessage: mockHandleMessage },
}));

import type { NextApiRequest, NextApiResponse } from "next";
import { encryptIntegrationSecret } from "@kalo/features/whatsapp-bot/src/integrationCredentials";
import handler from "./webhook";

const WEBHOOK_TOKEN = "token_for_vendor_12345678901234567890";

function createReq(headers: Record<string, string> = {}): NextApiRequest {
  return { method: "POST", headers, query: { token: WEBHOOK_TOKEN } } as unknown as NextApiRequest;
}

function createRes() {
  const res = {} as NextApiResponse & { _status?: number; _body?: unknown };
  res.status = vi.fn((code: number) => {
    res._status = code;
    return res;
  }) as unknown as NextApiResponse["status"];
  res.json = vi.fn((body: unknown) => {
    res._body = body;
    return res;
  }) as unknown as NextApiResponse["json"];
  return res;
}

const DELIVERY_ID = "delivery-12345678";
const EVENT = {
  id: DELIVERY_ID,
  type: "message.inbound",
  created_at: "2026-12-06T10:00:00.000Z",
  data: {
    message_id: "wamid.12345678",
    conversation_id: "conversation-12345678",
    contact: { id: "contact-12345678", phone_e164: "+254712345678", display_name: "Jane" },
    message: { type: "text", text: "Hi, I need a booking", timestamp: "2026-12-06T10:00:00.000Z" },
  },
};

function signedRequest(event = EVENT) {
  const rawBody = Buffer.from(JSON.stringify(event));
  mockGetRawBody.mockResolvedValue(rawBody);
  const signature = "sha256=" + crypto.createHmac("sha256", "webhook-secret").update(rawBody).digest("hex");
  return createReq({
    "x-mobiwave-signature": signature,
    "x-mobiwave-delivery": DELIVERY_ID,
  });
}

describe("MobiWave WA inbound webhook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv("KALO_INTEGRATION_ENCRYPTION_KEY", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=");
    mockPrisma.vendorProfile.findUnique.mockResolvedValue({ isApproved: true, isActive: true, whatsappEnabled: true, planSlug: "professional" });
    mockPrisma.whatsAppIntegration.findUnique.mockResolvedValue({
      id: "integration-1",
      userId: 42,
      apiKeyEncrypted: encryptIntegrationSecret("mw_live_test_key"),
      webhookSecretEncrypted: encryptIntegrationSecret("webhook-secret"),
      status: "ACTIVE",
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 202 }));
    mockPrisma.whatsAppWebhookEvent.create.mockResolvedValue({ id: "event-1", deliveryId: DELIVERY_ID });
    mockPrisma.whatsAppWebhookEvent.update.mockResolvedValue({ deliveryId: DELIVERY_ID });
    mockPrisma.whatsAppWebhookEvent.updateMany.mockResolvedValue({ count: 1 });
    mockHandleMessage.mockResolvedValue({
      replyText: "Welcome to Kalo",
      state: "MAIN_MENU",
      stkPushTriggered: false,
    });
  });

  it("verifies the MobiWave signature and sends the bot reply through MobiWave WA API", async () => {
    const res = createRes();
    await handler(signedRequest(), res);

    expect(res._status).toBe(200);
    expect(mockHandleMessage).toHaveBeenCalledWith({
      from: "+254712345678",
      body: "Hi, I need a booking",
      vendorUserId: 42,
    });
    expect(fetch).toHaveBeenCalledWith(
      "https://wap.mobiwave.co.ke/api/v1/messages",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer mw_live_test_key",
          "Idempotency-Key": "kalo-wa-delivery-12345678",
        }),
        body: JSON.stringify({
          to: "+254712345678",
          type: "text",
          text: { body: "Welcome to Kalo" },
        }),
      })
    );
    expect(mockPrisma.whatsAppWebhookEvent.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "event-1" },
        data: expect.objectContaining({ status: "COMPLETED" }),
      })
    );
  });

  it("does not run the bot for a disabled or non-entitled vendor", async () => {
    mockPrisma.vendorProfile.findUnique.mockResolvedValue({ isApproved: true, isActive: true, whatsappEnabled: true, planSlug: "basic" });
    const res = createRes();

    await handler(signedRequest(), res);

    expect(res._status).toBe(200);
    expect(res._body).toEqual({ status: "automation_disabled" });
    expect(mockHandleMessage).not.toHaveBeenCalled();
    expect(mockPrisma.whatsAppWebhookEvent.create).not.toHaveBeenCalled();
  });
  it("rejects a delivery whose body ID does not match the signed delivery header", async () => {
    const res = createRes();
    await handler(signedRequest({ ...EVENT, id: "different-delivery-id" }), res);

    expect(res._status).toBe(400);
    expect(mockHandleMessage).not.toHaveBeenCalled();
    expect(mockPrisma.whatsAppWebhookEvent.create).not.toHaveBeenCalled();
  });

  it("acknowledges unsupported non-text messages without retrying them", async () => {
    const event = {
      ...EVENT,
      data: {
        ...EVENT.data,
        message: { ...EVENT.data.message, type: "image", text: "" },
      },
    };
    const res = createRes();

    await handler(signedRequest(event), res);

    expect(res._status).toBe(200);
    expect(res._body).toEqual({ status: "ignored" });
    expect(mockHandleMessage).not.toHaveBeenCalled();
  });

  it("rejects an invalid signature before processing the message", async () => {
    const req = signedRequest();
    req.headers["x-mobiwave-signature"] = "sha256=" + "0".repeat(64);
    const res = createRes();

    await handler(req, res);

    expect(res._status).toBe(401);
    expect(mockHandleMessage).not.toHaveBeenCalled();
  });

  it("fails closed when webhook verification is not configured", async () => {
    mockPrisma.whatsAppIntegration.findUnique.mockResolvedValue(null);
    const res = createRes();

    await handler(createReq(), res);

    expect(res._status).toBe(404);
    expect(mockGetRawBody).not.toHaveBeenCalled();
  });

  it("acknowledges a completed delivery without processing it twice", async () => {
    mockPrisma.whatsAppWebhookEvent.create.mockRejectedValue({ code: "P2002" });
    mockPrisma.whatsAppWebhookEvent.findFirst.mockResolvedValue({ id: "event-1", status: "COMPLETED" });
    const res = createRes();

    await handler(signedRequest(), res);

    expect(res._status).toBe(200);
    expect(res._body).toEqual({ status: "duplicate" });
    expect(mockPrisma.whatsAppWebhookEvent.findFirst).toHaveBeenCalledWith({
      where: { integrationId: "integration-1", deliveryId: DELIVERY_ID },
    });
    expect(mockHandleMessage).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not replay a failed inbound event when no reply was persisted", async () => {
    mockPrisma.whatsAppWebhookEvent.create.mockRejectedValue({ code: "P2002" });
    mockPrisma.whatsAppWebhookEvent.findFirst.mockResolvedValue({
      id: "event-1",
      status: "FAILED",
      replyText: null,
    });
    const res = createRes();

    await handler(signedRequest(), res);

    expect(res._status).toBe(202);
    expect(res._body).toEqual({ status: "reconciliation_required" });
    expect(mockPrisma.whatsAppWebhookEvent.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "event-1", integrationId: "integration-1", status: "FAILED" },
        data: expect.objectContaining({ status: "RECONCILIATION_REQUIRED" }),
      })
    );
    expect(mockHandleMessage).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it("asks MobiWave to retry while another request still owns the event", async () => {
    mockPrisma.whatsAppWebhookEvent.create.mockRejectedValue({ code: "P2002" });
    mockPrisma.whatsAppWebhookEvent.findFirst.mockResolvedValue({
      id: "event-1",
      status: "PROCESSING",
      replyText: null,
      updatedAt: new Date(),
    });
    const res = createRes();

    await handler(signedRequest(), res);

    expect(res._status).toBe(503);
    expect(res._body).toEqual({
      status: "processing",
      message: "Retry this delivery ID shortly",
    });
    expect(mockHandleMessage).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not reclaim a stale processing event without a persisted reply", async () => {
    mockPrisma.whatsAppWebhookEvent.create.mockRejectedValue({ code: "P2002" });
    mockPrisma.whatsAppWebhookEvent.findFirst.mockResolvedValue({
      id: "event-1",
      status: "PROCESSING",
      replyText: null,
      updatedAt: new Date(Date.now() - 3 * 60 * 1000),
    });
    const res = createRes();

    await handler(signedRequest(), res);

    expect(res._status).toBe(202);
    expect(res._body).toEqual({ status: "reconciliation_required" });
    expect(mockHandleMessage).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(mockPrisma.whatsAppWebhookEvent.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "event-1", integrationId: "integration-1", status: "PROCESSING" },
        data: expect.objectContaining({ status: "RECONCILIATION_REQUIRED" }),
      })
    );
  });

  it("replays the persisted reply after a send failure without advancing the booking state twice", async () => {
    mockPrisma.whatsAppWebhookEvent.create.mockRejectedValue({ code: "P2002" });
    mockPrisma.whatsAppWebhookEvent.findFirst.mockResolvedValue({
      id: "event-1",
      status: "FAILED",
      replyText: "Your booking is confirmed",
    });
    const res = createRes();

    await handler(signedRequest(), res);

    expect(res._status).toBe(200);
    expect(mockHandleMessage).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: JSON.stringify({
          to: "+254712345678",
          type: "text",
          text: { body: "Your booking is confirmed" },
        }),
        headers: expect.objectContaining({ "Idempotency-Key": "kalo-wa-delivery-12345678" }),
      })
    );
  });

});