import prisma from "@kalo/prisma";
import { buildNonDelegationCredential } from "@kalo/lib/delegationCredential";
import { credentialForCalendarServiceSelect } from "@kalo/prisma/selects/credential";
import type { CredentialPayload } from "@kalo/types/Credential";

/**
 * Refreshes a Credential with fresh data from the database.
 *
 * @param credential
 */
export async function refreshCredential(credential: CredentialPayload): Promise<CredentialPayload> {
  const newCredential = await prisma.credential.findUnique({
    where: {
      id: credential.id,
    },
    select: credentialForCalendarServiceSelect,
  });

  if (!newCredential) {
    return credential;
  } else {
    return buildNonDelegationCredential(newCredential) as CredentialPayload;
  }
}
