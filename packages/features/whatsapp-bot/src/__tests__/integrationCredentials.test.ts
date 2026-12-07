import { afterEach, describe, expect, it, vi } from "vitest";
import { decryptIntegrationSecret, encryptIntegrationSecret } from "../integrationCredentials";

const KEY = Buffer.from("0123456789abcdef0123456789abcdef").toString("base64");

describe("MobiWave integration credential encryption", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("encrypts credentials with authenticated encryption and decrypts the same value", () => {
    vi.stubEnv("KALO_INTEGRATION_ENCRYPTION_KEY", KEY);
    const secret = "mw_live_vendor_secret_123456";
    const encrypted = encryptIntegrationSecret(secret);

    expect(encrypted).toMatch(/^kalo:enc:v1:/);
    expect(encrypted).not.toContain(secret);
    expect(decryptIntegrationSecret(encrypted)).toBe(secret);
  });

  it("uses a fresh nonce for every encryption", () => {
    vi.stubEnv("KALO_INTEGRATION_ENCRYPTION_KEY", KEY);
    const first = encryptIntegrationSecret("same-secret");
    const second = encryptIntegrationSecret("same-secret");

    expect(first).not.toBe(second);
    expect(decryptIntegrationSecret(first)).toBe("same-secret");
    expect(decryptIntegrationSecret(second)).toBe("same-secret");
  });

  it("rejects modified ciphertext or authentication tags", () => {
    vi.stubEnv("KALO_INTEGRATION_ENCRYPTION_KEY", KEY);
    const encrypted = encryptIntegrationSecret("credential-value");
    const parts = encrypted.split(":");
    parts[4] = Buffer.from("tampered-tag").toString("base64");

    expect(() => decryptIntegrationSecret(parts.join(":"))).toThrow();
  });

  it("fails closed when the encryption key is absent or invalid", () => {
    vi.stubEnv("KALO_INTEGRATION_ENCRYPTION_KEY", "");
    expect(() => encryptIntegrationSecret("credential-value")).toThrow(/not configured/);

    vi.stubEnv("KALO_INTEGRATION_ENCRYPTION_KEY", "not-a-32-byte-key");
    expect(() => encryptIntegrationSecret("credential-value")).toThrow(/32-byte key/);
  });

  it("rejects empty credentials and malformed encrypted envelopes", () => {
    vi.stubEnv("KALO_INTEGRATION_ENCRYPTION_KEY", KEY);
    expect(() => encryptIntegrationSecret("")).toThrow(/cannot be empty/);
    expect(() => decryptIntegrationSecret("kalo:enc:v1:broken")).toThrow(/Invalid integration secret envelope/);
    expect(() => decryptIntegrationSecret("plaintext-secret")).toThrow(/Unsupported integration secret format/);
  });
});
