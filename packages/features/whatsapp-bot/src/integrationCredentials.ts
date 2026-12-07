import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const PREFIX = "kalo:enc:v1:";

function key(): Buffer {
  const configured = process.env.KALO_INTEGRATION_ENCRYPTION_KEY;
  if (!configured) throw new Error("KALO_INTEGRATION_ENCRYPTION_KEY is not configured");
  const decoded = Buffer.from(configured, "base64");
  if (decoded.length !== 32) throw new Error("KALO_INTEGRATION_ENCRYPTION_KEY must be a base64-encoded 32-byte key");
  return decoded;
}

export function encryptIntegrationSecret(value: string): string {
  if (!value) throw new Error("Integration secret cannot be empty");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return PREFIX + [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64")).join(":");
}

/** Plaintext values are accepted only to support explicitly managed legacy migration. */
export function decryptIntegrationSecret(value: string): string {
  if (!value.startsWith(PREFIX)) return value;
  const [iv, tag, ciphertext] = value.slice(PREFIX.length).split(":");
  if (!iv || !tag || !ciphertext) throw new Error("Invalid integration secret envelope");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertext, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
