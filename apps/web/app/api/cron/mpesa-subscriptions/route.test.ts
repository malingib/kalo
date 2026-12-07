import { beforeEach, describe, expect, it, vi } from "vitest";

type Mock = ReturnType<typeof vi.fn>;

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    mPesaSubscription: { findMany: vi.fn() },
    vendorProfile: { updateMany: vi.fn() },
    mPesaTransaction: { findMany: vi.fn(), updateMany: vi.fn() },
    membership: { findMany: vi.fn() },
    booking: { findMany: vi.fn() },
    alert: { create: vi.fn(), createMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock("@kalo/prisma", () => ({ default: mockPrisma, prisma: mockPrisma }));
vi.mock("@kalo/features/mpesa/subscriptionService", () => ({
  initiatePremiumSubscriptionRenewal: vi.fn(),
  initiateVendorSubscriptionRenewal: vi.fn(),
  initiateWorkspaceSubscriptionRenewal: vi.fn(),
}));

import { initiateVendorSubscriptionRenewal } from "@kalo/features/mpesa/subscriptionService";
import { GET } from "./route";

describe("M-Pesa subscription reconciliation cron", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv("CRON_SECRET", "cron-secret");
    mockPrisma.mPesaSubscription.findMany.mockResolvedValue([]);
    mockPrisma.vendorProfile.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.mPesaTransaction.findMany.mockResolvedValue([]);
    mockPrisma.mPesaTransaction.updateMany.mockResolvedValue({ count: 1 });
    mockPrisma.booking.findMany.mockResolvedValue([]);
    mockPrisma.alert.create.mockResolvedValue({ id: "alert-1" });
    mockPrisma.alert.createMany.mockResolvedValue({ count: 1 });
    mockPrisma.membership.findMany.mockResolvedValue([]);
    mockPrisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(mockPrisma)
    );
  });

  it("rejects requests without the cron secret", async () => {
    const res = await GET(new Request("https://kalo.local/api/cron/mpesa-subscriptions"));

    expect(res.status).toBe(401);
    expect(mockPrisma.mPesaTransaction.findMany).not.toHaveBeenCalled();
  });

  it("suspends vendor storefronts only after the seven-day grace period", async () => {
    mockPrisma.mPesaSubscription.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: "vendor-subscription", userId: 77 }]);

    const res = await GET(
      new Request("https://kalo.local/api/cron/mpesa-subscriptions", {
        headers: { authorization: "Bearer cron-secret" },
      })
    );

    expect(res.status).toBe(200);
    expect(mockPrisma.vendorProfile.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 77, isActive: true },
        data: { isActive: false, suspensionReason: "BILLING" },
      })
    );
    await expect(res.json()).resolves.toMatchObject({ suspendedVendors: 1 });
  });
  it("sends a customer-authorized renewal prompt for due vendor subscriptions", async () => {
    mockPrisma.mPesaSubscription.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: "vendor-subscription", userId: 77, teamId: null, subscriptionType: "VENDOR" }])
      .mockResolvedValueOnce([]);

    const res = await GET(
      new Request("https://kalo.local/api/cron/mpesa-subscriptions", {
        headers: { authorization: "Bearer cron-secret" },
      })
    );

    expect(res.status).toBe(200);
    expect(initiateVendorSubscriptionRenewal).toHaveBeenCalledWith({
      subscriptionId: "vendor-subscription",
      userId: 77,
    });
    await expect(res.json()).resolves.toMatchObject({ promptSent: 1, failed: 0 });
  });
  it("moves stale callback processing into reconciliation and alerts the booking owner", async () => {
    mockPrisma.mPesaTransaction.findMany.mockResolvedValue([
      {
        id: "tx-processing",
        status: "PROCESSING",
        paymentId: 99,
        bookingUid: "booking-1",
      },
    ]);
    mockPrisma.booking.findMany.mockResolvedValue([{ uid: "booking-1", userId: 42 }]);

    const res = await GET(
      new Request("https://kalo.local/api/cron/mpesa-subscriptions", {
        headers: { authorization: "Bearer cron-secret" },
      })
    );

    expect(res.status).toBe(200);
    expect(mockPrisma.mPesaTransaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          source: "booking-payment",
          OR: expect.arrayContaining([
            expect.objectContaining({ status: "PROCESSING", updatedAt: { lte: expect.any(Date) } }),
          ]),
        }),
      })
    );
    expect(mockPrisma.mPesaTransaction.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: "tx-processing",
          status: "PROCESSING",
          updatedAt: { lte: expect.any(Date) },
        }),
        data: expect.objectContaining({ status: "RECONCILIATION_REQUIRED" }),
      })
    );
    expect(mockPrisma.alert.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 42,
          type: "PAYMENT_RECONCILIATION_REQUIRED",
          metadata: expect.objectContaining({ bookingUid: "booking-1", transactionId: "tx-processing" }),
        }),
      })
    );
  });
});
