import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { decryptSecret } from "@kalo/lib/crypto/keyring";
import {
  buildCredentialCreateData,
  buildCredentialUpdateData,
  readCredentialKey,
} from "./CredentialDataService";

const keyOne = Buffer.alloc(32, 1).toString("base64url");
const keyTwo = Buffer.alloc(32, 2).toString("base64url");

describe("CredentialDataService", () => {
  beforeEach(() => {
    vi.stubEnv("KALO_KEYRING_CREDENTIALS_CURRENT", "K1");
    vi.stubEnv("KALO_KEYRING_CREDENTIALS_K1", keyOne);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("persists only an encrypted envelope and clears the legacy JSON key", () => {
    const data = buildCredentialCreateData({
      type: "google_calendar",
      appId: "google-calendar",
      userId: 12,
      key: { access_token: "secret-token", refresh_token: "refresh-token" },
    });

    expect(data.key).toEqual({});
    expect(typeof data.encryptedKey).toBe("string");
    expect(data.encryptedKey).not.toContain("secret-token");
    expect(readCredentialKey(data).key).toEqual({
      access_token: "secret-token",
      refresh_token: "refresh-token",
    });
  });

  it("encrypts replacement credentials and clears plaintext key data", () => {
    const update = buildCredentialUpdateData("google_calendar", { access_token: "new-secret" });
    expect(update.key).toEqual({});
    expect(update.encryptedKey).not.toContain("new-secret");
    expect(readCredentialKey({ type: "google_calendar", key: update.key, encryptedKey: update.encryptedKey }).key)
      .toEqual({ access_token: "new-secret" });
  });

  it("migrates a legacy plaintext record into an encrypted envelope", () => {
    const migrated = readCredentialKey({
      type: "google_calendar",
      key: { access_token: "legacy-secret" },
      encryptedKey: null,
    });

    expect(migrated.migratedLegacy).toBe(true);
    expect(migrated.key).toEqual({ access_token: "legacy-secret" });
    expect(migrated.encryptedKey).not.toContain("legacy-secret");
  });

  it("re-encrypts an old key version with the current key during reads", () => {
    vi.stubEnv("KALO_KEYRING_CREDENTIALS_CURRENT", "K0");
    vi.stubEnv("KALO_KEYRING_CREDENTIALS_K0", keyOne);
    const oldEnvelope = buildCredentialUpdateData("google_calendar", { access_token: "rotate-me" }).encryptedKey;
    vi.stubEnv("KALO_KEYRING_CREDENTIALS_CURRENT", "K1");
    vi.stubEnv("KALO_KEYRING_CREDENTIALS_K1", keyTwo);

    const result = readCredentialKey({
      type: "google_calendar",
      key: {},
      encryptedKey: oldEnvelope,
    });

    expect(result.rotated).toBe(true);
    expect(result.key).toEqual({ access_token: "rotate-me" });
    const parsed = JSON.parse(result.encryptedKey);
    expect(parsed.kid).toBe("K1");
    expect(
      JSON.parse(
        decryptSecret({
          envelope: parsed,
          aad: { type: "google_calendar" },
        })
      )
    ).toEqual({ access_token: "rotate-me" });
  });

  it("fails closed when the credential keyring is not configured", () => {
    vi.stubEnv("KALO_KEYRING_CREDENTIALS_CURRENT", "");
    expect(() =>
      buildCredentialCreateData({
        type: "google_calendar",
        appId: "google-calendar",
        userId: 12,
        key: { access_token: "must-not-be-stored-plaintext" },
      })
    ).toThrow(/Missing env var/);
  });
});
