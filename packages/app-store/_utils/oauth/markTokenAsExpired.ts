import { CredentialRepository } from "@kalo/features/credentials/repositories/CredentialRepository";
import type { Prisma } from "@kalo/prisma/client";
import type { CredentialPayload } from "@kalo/types/Credential";

import { getTokenObjectFromCredential } from "./getTokenObjectFromCredential";

export const markTokenAsExpired = async (credential: CredentialPayload) => {
  const tokenResponse = getTokenObjectFromCredential(credential);
  if (credential && credential.key) {
    await CredentialRepository.updateWhereId({
      id: credential.id,
      data: {
        key: {
          ...tokenResponse,
          expiry_date: Date.now() - 3600 * 1000,
        } as Prisma.InputJsonValue,
      },
    });
  }
};
