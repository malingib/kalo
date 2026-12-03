import { decryptAndMaybeReencrypt, encryptSecret, type SecretEnvelopeV1 } from "@kalo/lib/crypto/keyring";

export type CredentialCreateData = {
  type: string;
  /** Legacy Prisma column retained as an empty object; secrets live in encryptedKey only. */
  key: object;
  userId?: number | null;
  teamId?: number | null;
  appId: string;
  delegationCredentialId?: string | null;
  encryptedKey: string;
};

export type CredentialRecord = {
  id?: number;
  type: string;
  key: unknown;
  encryptedKey?: string | null;
};

function credentialAad(type: string) {
  return { type };
}

function assertCredentialObject(value: unknown): asserts value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Credential payload must be a JSON object");
  }
}

function parseEnvelope(value: string): SecretEnvelopeV1 {
  const parsed: unknown = JSON.parse(value);
  if (
    !parsed ||
    typeof parsed !== "object" ||
    (parsed as SecretEnvelopeV1).v !== 1 ||
    (parsed as SecretEnvelopeV1).alg !== "AES-256-GCM" ||
    (parsed as SecretEnvelopeV1).ring !== "CREDENTIALS" ||
    typeof (parsed as SecretEnvelopeV1).kid !== "string" ||
    typeof (parsed as SecretEnvelopeV1).nonce !== "string" ||
    typeof (parsed as SecretEnvelopeV1).ct !== "string" ||
    typeof (parsed as SecretEnvelopeV1).tag !== "string"
  ) {
    throw new Error("Credential encryption envelope is invalid");
  }
  return parsed as SecretEnvelopeV1;
}

/**
 * Encrypts credentials before persistence. Encryption is mandatory: a missing or
 * invalid keyring is an operational error and must never silently store plaintext.
 */
export function buildCredentialCreateData(data: {
  type: string;
  key: object;
  userId?: number | null;
  teamId?: number | null;
  appId: string;
  delegationCredentialId?: string | null;
}): CredentialCreateData {
  assertCredentialObject(data.key);
  const encryptedKey = encryptSecret({
    ring: "CREDENTIALS",
    plaintext: JSON.stringify(data.key),
    aad: credentialAad(data.type),
  });

  return {
    ...data,
    key: {},
    encryptedKey: JSON.stringify(encryptedKey),
  };
}

/**
 * Reads encrypted credentials for server-side use. Legacy rows are returned only
 * so callers can migrate them; callers should immediately persist the returned
 * envelope and clear the legacy key column.
 */
export function readCredentialKey(record: CredentialRecord): {
  key: Record<string, unknown>;
  encryptedKey: string;
  migratedLegacy: boolean;
  rotated: boolean;
} {
  if (record.encryptedKey) {
    const { plaintext, updatedEnvelope } = decryptAndMaybeReencrypt({
      envelope: parseEnvelope(record.encryptedKey),
      aad: credentialAad(record.type),
    });
    const key: unknown = JSON.parse(plaintext);
    if (!key || typeof key !== "object" || Array.isArray(key)) {
      throw new Error("Decrypted credential payload must be a JSON object");
    }
    return {
      key: key as Record<string, unknown>,
      encryptedKey: JSON.stringify(updatedEnvelope ?? parseEnvelope(record.encryptedKey)),
      migratedLegacy: false,
      rotated: Boolean(updatedEnvelope),
    };
  }

  if (!record.key || typeof record.key !== "object" || Array.isArray(record.key)) {
    throw new Error("Legacy credential payload is invalid");
  }

  const envelope = encryptSecret({
    ring: "CREDENTIALS",
    plaintext: JSON.stringify(record.key),
    aad: credentialAad(record.type),
  });
  return {
    key: record.key as Record<string, unknown>,
    encryptedKey: JSON.stringify(envelope),
    migratedLegacy: true,
    rotated: false,
  };
}

/** Encrypt a replacement payload and clear the legacy plaintext JSON column. */
export function buildCredentialUpdateData(type: string, key: object) {
  assertCredentialObject(key);
  const envelope = encryptSecret({
    ring: "CREDENTIALS",
    plaintext: JSON.stringify(key),
    aad: credentialAad(type),
  });
  return {
    key: {},
    encryptedKey: JSON.stringify(envelope),
  };
}
