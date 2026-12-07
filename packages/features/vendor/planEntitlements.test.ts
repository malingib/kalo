import { describe, expect, it } from "vitest";
import {
  canCreateVendorService,
  getVendorGraceDeadline,
  getVendorPlan,
  getVendorPlanSlug,
  VENDOR_GRACE_PERIOD_DAYS,
} from "./planEntitlements";

describe("vendor plan entitlements", () => {
  it("defines the public plan prices and service caps", () => {
    expect(getVendorPlan("starter")).toMatchObject({ amountKes: 0, maxServices: 3 });
    expect(getVendorPlan("basic")).toMatchObject({ amountKes: 1000, maxServices: 10 });
    expect(getVendorPlan("professional")).toMatchObject({ amountKes: 2500, maxServices: 30, whatsappAutomation: true });
    expect(getVendorPlan("business")).toMatchObject({ amountKes: 5000, maxServices: null });
  });

  it("fails safely to Starter for unknown plan slugs", () => {
    expect(getVendorPlan("unrecognised").maxServices).toBe(3);
    expect(getVendorPlanSlug("Professional")).toBe("professional");
    expect(getVendorPlanSlug("not-a-plan")).toBeNull();
  });

  it("enforces finite service caps and leaves Business unlimited", () => {
    expect(canCreateVendorService("starter", 2)).toBe(true);
    expect(canCreateVendorService("starter", 3)).toBe(false);
    expect(canCreateVendorService("basic", 10)).toBe(false);
    expect(canCreateVendorService("professional", 29)).toBe(true);
    expect(canCreateVendorService("business", 1000)).toBe(true);
  });

  it("uses a seven-day grace period after the paid-through date", () => {
    const end = new Date("2026-12-01T00:00:00.000Z");
    expect(VENDOR_GRACE_PERIOD_DAYS).toBe(7);
    expect(getVendorGraceDeadline(end).toISOString()).toBe("2026-12-08T00:00:00.000Z");
  });
});
