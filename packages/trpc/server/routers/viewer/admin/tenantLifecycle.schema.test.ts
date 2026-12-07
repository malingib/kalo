import { describe, expect, it } from "vitest";

import {
  ZGetTenantLifecycleAuditSchema,
  ZTransitionTenantLifecycleSchema,
} from "./tenantLifecycle.schema";
import { ZListTenantLifecycleSchema } from "./listTenantLifecycle.schema";

describe("tenant lifecycle input schemas", () => {
  describe("transition", () => {
    it("accepts suspension with a non-empty reason", () => {
      expect(
        ZTransitionTenantLifecycleSchema.safeParse({
          teamId: 12,
          action: "SUSPEND",
          reason: "Repeated policy violations",
        }).success
      ).toBe(true);
    });

    it("requires a reason for suspension and archival", () => {
      for (const action of ["SUSPEND", "ARCHIVE"] as const) {
        expect(
          ZTransitionTenantLifecycleSchema.safeParse({
            teamId: 12,
            action,
          }).success
        ).toBe(false);
      }
    });

    it("rejects a whitespace-only reason for suspension", () => {
      expect(
        ZTransitionTenantLifecycleSchema.safeParse({
          teamId: 12,
          action: "SUSPEND",
          reason: "   ",
        }).success
      ).toBe(false);
    });

    it("allows restoration without a reason", () => {
      expect(
        ZTransitionTenantLifecycleSchema.safeParse({
          teamId: 12,
          action: "RESTORE",
        }).success
      ).toBe(true);
    });

    it("rejects invalid tenant IDs and overlong reasons", () => {
      expect(
        ZTransitionTenantLifecycleSchema.safeParse({
          teamId: 0,
          action: "RESTORE",
        }).success
      ).toBe(false);
      expect(
        ZTransitionTenantLifecycleSchema.safeParse({
          teamId: 12,
          action: "ARCHIVE",
          reason: "x".repeat(1001),
        }).success
      ).toBe(false);
    });
  });

  describe("audit query", () => {
    it("defaults the audit limit and validates its bounds", () => {
      expect(ZGetTenantLifecycleAuditSchema.parse({ teamId: 12 }).limit).toBe(50);
      expect(
        ZGetTenantLifecycleAuditSchema.safeParse({ teamId: 12, limit: 101 }).success
      ).toBe(false);
    });
  });

  describe("tenant list", () => {
    it("defaults to all statuses and trims the search term", () => {
      expect(ZListTenantLifecycleSchema.parse({})).toEqual({ status: "ALL" });
      expect(
        ZListTenantLifecycleSchema.parse({ status: "SUSPENDED", search: "  Acme  " })
      ).toEqual({ status: "SUSPENDED", search: "Acme" });
    });
  });
});
