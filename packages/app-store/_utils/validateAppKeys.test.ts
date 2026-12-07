import { describe, expect, it } from "vitest";

import { shouldEnableApp } from "./validateAppKeys";

describe("shouldEnableApp", () => {
  describe("apps without key schemas", () => {
    it("allows apps that do not define a server-side key schema", () => {
      expect(shouldEnableApp("unknown-app", null)).toBe(true);
      expect(shouldEnableApp("unknown-app", {})).toBe(true);
    });
  });

  describe("apps with required credentials", () => {
    it("rejects missing Google Calendar credentials", () => {
      expect(shouldEnableApp("googlecalendar", null)).toBe(false);
      expect(shouldEnableApp("googlecalendar", undefined)).toBe(false);
      expect(shouldEnableApp("googlecalendar", {})).toBe(false);
    });

    it("rejects malformed Google Calendar credentials", () => {
      const validCredentials = {
        client_id: "client-id",
        client_secret: "client-secret",
        redirect_uris: ["https://example.com/oauth/callback"],
      };

      expect(
        shouldEnableApp("googlecalendar", {
          ...validCredentials,
          client_id: "",
        })
      ).toBe(false);
      expect(
        shouldEnableApp("googlecalendar", {
          ...validCredentials,
          redirect_uris: ["not-a-url"],
        })
      ).toBe(false);
      expect(shouldEnableApp("googlecalendar", [] as never)).toBe(false);
      expect(shouldEnableApp("googlecalendar", "invalid" as never)).toBe(false);
      expect(shouldEnableApp("googlecalendar", 123 as never)).toBe(false);
    });

    it("accepts complete Google Calendar credentials", () => {
      expect(
        shouldEnableApp("googlecalendar", {
          client_id: "client-id",
          client_secret: "client-secret",
          redirect_uris: ["https://example.com/oauth/callback"],
        })
      ).toBe(true);
    });

    it("accepts a single redirect URI and normalizes it through the schema", () => {
      expect(
        shouldEnableApp("googlecalendar", {
          client_id: "client-id",
          client_secret: "client-secret",
          redirect_uris: "https://example.com/oauth/callback",
        })
      ).toBe(true);
    });
  });

  describe("apps with empty key schemas", () => {
    it("allows M-Pesa and QR Code without server-side credentials", () => {
      expect(shouldEnableApp("mpesa", null)).toBe(true);
      expect(shouldEnableApp("mpesa", undefined)).toBe(true);
      expect(shouldEnableApp("qr_code", {})).toBe(true);
    });
  });
});
