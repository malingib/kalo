import { decryptSecret, type SecretEnvelopeV1 } from "@kalo/lib/crypto/keyring";

function decryptCredentialPayload<T extends Record<string, unknown>>(credential: T): T {
  const encryptedKey = credential.encryptedKey;
  const type = credential.type;
  if (typeof encryptedKey !== "string" || typeof type !== "string") return credential;

  const envelope: unknown = JSON.parse(encryptedKey);
  if (
    !envelope ||
    typeof envelope !== "object" ||
    (envelope as SecretEnvelopeV1).v !== 1 ||
    (envelope as SecretEnvelopeV1).alg !== "AES-256-GCM" ||
    (envelope as SecretEnvelopeV1).ring !== "CREDENTIALS"
  ) {
    throw new Error("Credential encryption envelope is invalid");
  }

  const plaintext = decryptSecret({
    envelope: envelope as SecretEnvelopeV1,
    aad: { type },
  });
  const key: unknown = JSON.parse(plaintext);
  if (!key || typeof key !== "object" || Array.isArray(key)) {
    throw new Error("Decrypted credential payload must be a JSON object");
  }

  // Keep the existing internal credential payload contract while ensuring the
  // database column itself contains only the encrypted envelope.
  const { encryptedKey: _encryptedKey, ...credentialWithoutEnvelope } = credential;
  return { ...credentialWithoutEnvelope, key } as unknown as T;
}

export function isInMemoryDelegationCredential({
  credentialId,
}: {
  credentialId: number | null | undefined;
}) {
  // Though it is set as -1 right now, but we might want to set it to some other negative value.
  return typeof credentialId === "number" && credentialId < 0;
}

export const isDelegationCredential = isInMemoryDelegationCredential;

export const buildNonDelegationCredential = <T extends Record<string, unknown> | null>(credential: T) => {
  type WithDelegationCredential = T extends null
    ? null
    : T & {
        delegatedTo: null;
        delegatedToId: null;
        delegationCredentialId: null;
      };

  if (!credential) return null as WithDelegationCredential;
  const hydrated = decryptCredentialPayload(credential);
  return {
    ...hydrated,
    delegatedTo: null,
    delegatedToId: null,
    delegationCredentialId: null,
  } as WithDelegationCredential;
};

export const buildNonDelegationCredentials = <T extends Record<string, unknown>>(credentials: T[]) => {
  return credentials.map(buildNonDelegationCredential) as (T & {
    delegatedTo: null;
    delegatedToId: null;
  })[];
};
