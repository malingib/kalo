import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    $transaction: vi.fn(),
  },
}));

vi.mock("@kalo/prisma", () => ({ prisma: prismaMock }));

import transitionTenantLifecycleHandler from "./transitionTenantLifecycle.handler";

describe("transitionTenantLifecycleHandler", () => {
  const txMock = {
    $queryRaw: vi.fn(),
    $executeRaw: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(async (callback: (tx: typeof txMock) => unknown) =>
      callback(txMock)
    );
  });

  it("suspends an active organization inside a transaction and returns the transition", async () => {
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 12, tenantLifecycleStatus: "ACTIVE" }])
      .mockResolvedValueOnce([{ set_config: "validation" }]);

    const result = await transitionTenantLifecycleHandler({
      ctx: { user: { id: 44 } } as never,
      input: { teamId: 12, action: "SUSPEND", reason: "Policy violation" },
    });

    expect(prismaMock.$transaction).toHaveBeenCalledOnce();
    expect(txMock.$queryRaw).toHaveBeenCalledTimes(2);
    expect(txMock.$executeRaw).toHaveBeenCalledOnce();
    expect(result).toEqual({
      success: true,
      teamId: 12,
      previousStatus: "ACTIVE",
      status: "SUSPENDED",
      action: "SUSPEND",
    });
  });

  it("rejects transitions for unknown organizations", async () => {
    txMock.$queryRaw.mockResolvedValueOnce([]);

    await expect(
      transitionTenantLifecycleHandler({
        ctx: { user: { id: 44 } } as never,
        input: { teamId: 999, action: "RESTORE" },
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect(txMock.$executeRaw).not.toHaveBeenCalled();
  });

  it("rejects suspension when the organization is not active", async () => {
    txMock.$queryRaw.mockResolvedValueOnce([
      { id: 12, tenantLifecycleStatus: "SUSPENDED" },
    ]);

    await expect(
      transitionTenantLifecycleHandler({
        ctx: { user: { id: 44 } } as never,
        input: { teamId: 12, action: "SUSPEND", reason: "Duplicate action" },
      })
    ).rejects.toMatchObject({ code: "CONFLICT" });

    expect(txMock.$executeRaw).not.toHaveBeenCalled();
  });

  it("restores a suspended organization to active", async () => {
    txMock.$queryRaw
      .mockResolvedValueOnce([{ id: 12, tenantLifecycleStatus: "SUSPENDED" }])
      .mockResolvedValueOnce([{ set_config: "validation" }]);

    const result = await transitionTenantLifecycleHandler({
      ctx: { user: { id: 44 } } as never,
      input: { teamId: 12, action: "RESTORE" },
    });

    expect(result).toMatchObject({
      previousStatus: "SUSPENDED",
      status: "ACTIVE",
      action: "RESTORE",
    });
    expect(txMock.$executeRaw).toHaveBeenCalledOnce();
  });
});
