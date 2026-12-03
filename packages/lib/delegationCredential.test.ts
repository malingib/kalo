import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { encryptSecret } from "@kalo/lib/crypto/keyring";
import { buildNonDelegationCredential } from "./delegationCredential";

describe("buildNonDelegationCredential", () => {
  beforeEach(() => {
    vi.stubEnv("KALO_KEYRING_CREDENTIALS_CURRENT", "K1");
    vi.stubEnv("KALO_KEYRING_CREDENTIALS_K1", Buffer.alloc(32, 7).toString("base64url"));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("hydrates the legacy key property from an encrypted envelope", () => {
    const encryptedKey = encryptSecret({
      ring: "CREDENTIALS",
      plaintext: JSON.stringify({ access_token: "server-only-token" }),
      aad: { type: "google_calendar" },
    });

    const credential = buildNonDelegationCredential({
      id: 42,
      type: "google_calendar",
      key: {},
      encryptedKey: JSON.stringify(encryptedKey),
    });

    expect(credential?.key).toEqual({ access_token: "server-only-token" });
    expect(credential?.encryptedKey).toBe(JSON.stringify(encryptedKey));
    expect(credential?.delegatedTo).toBeNull();
  });

  it("keeps legacy plaintext records readable during the migration window", () => {
    const credential = buildNonDelegationCredential({
      id: 43,
      type: "google_calendar",
      key: { access_token: "legacy-token" },
      encryptedKey: null,
    });

    expect(credential?.key).toEqual({ access_token: "legacy-token" });
  });
});
