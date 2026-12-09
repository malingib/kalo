import type { z } from "zod";

import { enrichUserWithDelegationCredentialsIncludeServiceAccountKey } from "@kalo/app-store/delegationCredential";
import { UserRepository } from "@kalo/features/users/repositories/UserRepository";
import { buildNonDelegationCredentials } from "@kalo/lib/delegationCredential";
import prisma from "@kalo/prisma";
import { credentialForCalendarServiceSelect } from "@kalo/prisma/selects/credential";
import type { EventTypeMetaDataSchema } from "@kalo/prisma/zod-utils";
import type { CredentialPayload } from "@kalo/types/Credential";

export type EventType = {
  userId?: number | null;
  team?: { id: number | null; parentId: number | null } | null;
  parentId?: number | null;
  metadata: z.infer<typeof EventTypeMetaDataSchema>;
} | null;

/**
 * Gets credentials from the user, team, and org if applicable
 *
 */
export const getAllCredentialsIncludeServiceAccountKey = async (
  user: { id: number; username: string | null; email: string; credentials: CredentialPayload[] },
  eventType: EventType
) => {
  let allCredentials = Array.isArray(user.credentials) ? buildNonDelegationCredentials(user.credentials) : [];

  if (eventType?.team?.id) {
    const teamCredentialsQuery = await prisma.credential.findMany({
      where: {
        teamId: eventType.team.id,
      },
      select: credentialForCalendarServiceSelect,
    });
    if (Array.isArray(teamCredentialsQuery)) {
      allCredentials.push(...buildNonDelegationCredentials(teamCredentialsQuery));
    }
  }

  if (eventType?.parentId) {
    const teamCredentialsQuery = await prisma.team.findFirst({
      where: {
        eventTypes: {
          some: {
            id: eventType.parentId,
          },
        },
      },
      select: {
        credentials: {
          select: credentialForCalendarServiceSelect,
        },
      },
    });
    if (teamCredentialsQuery?.credentials && Array.isArray(teamCredentialsQuery.credentials)) {
      allCredentials.push(...buildNonDelegationCredentials(teamCredentialsQuery.credentials));
    }
  }

  const { profile } = await new UserRepository(prisma).enrichUserWithItsProfile({
    user: user,
  });

  if (profile?.organizationId) {
    const org = await prisma.team.findUnique({
      where: {
        id: profile.organizationId,
      },
      select: {
        credentials: {
          select: credentialForCalendarServiceSelect,
        },
      },
    });

    if (org?.credentials && Array.isArray(org.credentials)) {
      allCredentials.push(...buildNonDelegationCredentials(org.credentials));
    }
  }

  // CRM integrations and their legacy "other_calendar" credential types
  // have been removed from Kalo. Never expose those credentials to booking flows.
  allCredentials = allCredentials.filter(
    (credential) => !credential.type.includes("_crm") && !credential.type.includes("_other_calendar")
  );

  const userWithDelegationCredentials = await enrichUserWithDelegationCredentialsIncludeServiceAccountKey({
    user: { ...user, credentials: allCredentials },
  });

  return userWithDelegationCredentials.credentials;
};
