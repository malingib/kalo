import { buildNonDelegationCredential } from "@kalo/lib/delegationCredential";
import { buildCredentialCreateData, buildCredentialUpdateData } from "@kalo/features/credentials/services/CredentialDataService";
import type { CredentialCreateData } from "@kalo/features/credentials/services/CredentialDataService";
import logger from "@kalo/lib/logger";
import { prisma } from "@kalo/prisma";
import type { Prisma, PrismaClient } from "@kalo/prisma/client";
import { safeCredentialSelect } from "@kalo/prisma/selects/credential";
import { credentialForCalendarServiceSelect } from "@kalo/prisma/selects/credential";

const log = logger.getSubLogger({ prefix: ["CredentialRepository"] });

type CredentialCreateInput = CredentialCreateData;

type CredentialUpdateInput = {
  type?: string;
  key?: object;
  userId?: number;
  appId?: string;
  delegationCredentialId?: string | null;
  invalid?: boolean;
};

export class CredentialRepository {
  constructor(private prismaClient: PrismaClient) {}

  async findByCredentialId(id: number) {
    return this.prismaClient.credential.findUnique({
      where: { id },
      select: safeCredentialSelect,
    });
  }

  async findByIds({ ids }: { ids: number[] }): Promise<{ id: number; appId: string | null }[]> {
    if (ids.length === 0) return [];
    return this.prismaClient.credential.findMany({
      where: { id: { in: ids } },
      select: { id: true, appId: true },
    });
  }

  async findByIdWithDelegationCredential(id: number) {
    const credential = await this.prismaClient.credential.findUnique({
      where: { id },
      select: {
        ...credentialForCalendarServiceSelect,
        delegationCredential: true,
      },
    });
    return buildNonDelegationCredential(credential);
  }

  static async create(data: CredentialCreateInput) {
    const credential = await prisma.credential.create({
      data: buildCredentialCreateData(data),
    });
    return buildNonDelegationCredential(credential);
  }
  static async findByAppIdAndUserId({ appId, userId }: { appId: string; userId: number }) {
    const credential = await prisma.credential.findFirst({
      where: {
        appId,
        userId,
      },
    });
    return buildNonDelegationCredential(credential);
  }

  /**
   * Doesn't retrieve key field as that has credentials
   */
  static async findFirstByIdWithUser({ id }: { id: number }) {
    const credential = await prisma.credential.findUnique({
      where: { id },
      select: safeCredentialSelect,
    });
    return buildNonDelegationCredential(credential);
  }

  /**
   * Includes 'key' field which is sensitive data.
   */
  static async findFirstByIdWithKeyAndUser({ id }: { id: number }) {
    const credential = await prisma.credential.findUnique({
      where: { id },
      select: { ...safeCredentialSelect, key: true, encryptedKey: true },
    });
    return buildNonDelegationCredential(credential);
  }

  static async findFirstByAppIdAndUserId({ appId, userId }: { appId: string; userId: number }) {
    const credential = await prisma.credential.findFirst({
      where: { appId, userId },
    });
    return buildNonDelegationCredential(credential);
  }

  static async findFirstByUserIdAndType({ userId, type }: { userId: number; type: string }) {
    const credential = await prisma.credential.findFirst({
      where: { userId, type },
    });
    return buildNonDelegationCredential(credential);
  }

  static async deleteById({ id }: { id: number }) {
    await prisma.credential.delete({ where: { id } });
  }

  static async updateCredentialById({ id, data }: { id: number; data: CredentialUpdateInput }) {
    const updateData: Prisma.CredentialUpdateInput = { ...data };
    if (data.key) {
      const credentialType =
        data.type ?? (await prisma.credential.findUniqueOrThrow({ where: { id }, select: { type: true } })).type;
      Object.assign(updateData, buildCredentialUpdateData(credentialType, data.key));
    }
    await prisma.credential.update({ where: { id }, data: updateData });
  }

  static async deleteAllByDelegationCredentialId({
    delegationCredentialId,
  }: {
    delegationCredentialId: string;
  }) {
    return prisma.credential.deleteMany({ where: { delegationCredentialId } });
  }

  static async findCredentialForCalendarServiceById({ id }: { id: number }) {
    const dbCredential = await prisma.credential.findUnique({
      where: { id },
      select: credentialForCalendarServiceSelect,
    });

    if (!dbCredential) {
      return dbCredential;
    }

    return buildNonDelegationCredential(dbCredential);
  }

  static async findByIdIncludeDelegationCredential({ id }: { id: number }) {
    const dbCredential = await prisma.credential.findUnique({
      where: { id },
      select: {
        ...credentialForCalendarServiceSelect,
        delegationCredential: true,
      },
    });

    return buildNonDelegationCredential(dbCredential);
  }

  static async findAllDelegationByUserIdsListAndDelegationCredentialIdAndType({
    userIds,
    delegationCredentialId,
    type,
  }: {
    userIds: number[];
    delegationCredentialId: string;
    type: string;
  }) {
    return prisma.credential.findMany({
      where: {
        userId: {
          in: userIds,
        },
        delegationCredentialId,
        type,
      },
      select: {
        userId: true,
      },
    });
  }

  static async findAllDelegationByTypeIncludeUserAndTake({ type, take }: { type: string; take: number }) {
    // This query is specifically for delegation records. Preserve the non-null
    // delegationCredentialId instead of passing these rows through the
    // non-delegation credential hydrator, which intentionally nulls that field.
    // Select only the fields consumed by the selected-calendars cron; no secret
    // payload (plaintext or encrypted) is needed by this workflow.
    return prisma.credential.findMany({
      where: {
        delegationCredentialId: { not: null },
        type,
      },
      select: {
        id: true,
        userId: true,
        delegationCredentialId: true,
        user: {
          select: {
            email: true,
            id: true,
          },
        },
      },
      take,
    });
  }

  static async findUniqueByUserIdAndDelegationCredentialId({
    userId,
    delegationCredentialId,
  }: {
    userId: number;
    delegationCredentialId: string;
  }) {
    const delegationUserCredentials = await prisma.credential.findMany({
      where: {
        userId,
        delegationCredentialId,
      },
    });

    if (delegationUserCredentials.length > 1) {
      // Instead of crashing use the first one and log for observability
      // TODO: Plan to add a unique constraint on userId and delegationCredentialId
      log.error(`DelegationCredential: Multiple delegation user credentials found - this should not happen`, {
        userId,
        delegationCredentialId,
      });
    }

    return buildNonDelegationCredential(delegationUserCredentials[0]);
  }

  static async updateWhereUserIdAndDelegationCredentialId({
    userId,
    delegationCredentialId,
    data,
  }: {
    userId: number;
    delegationCredentialId: string;
    data: {
      key: Prisma.InputJsonValue;
    };
  }) {
    const credentials = await prisma.credential.findMany({
      where: { userId, delegationCredentialId },
      select: { id: true, type: true },
    });
    for (const credential of credentials) {
      await prisma.credential.update({
        where: { id: credential.id },
        data: buildCredentialUpdateData(credential.type, data.key as object),
      });
    }
    return { count: credentials.length };
  }

  static async createDelegationCredential({
    userId,
    delegationCredentialId,
    type,
    key,
    appId,
  }: {
    userId: number;
    delegationCredentialId: string;
    type: string;
    key: Prisma.InputJsonValue;
    appId: string;
    encryptedKey?: string | null;
  }) {
    const credential = await prisma.credential.create({
      data: buildCredentialCreateData({
        userId,
        delegationCredentialId,
        type,
        key: key as object,
        appId,
      }),
    });
    return buildNonDelegationCredential(credential);
  }

  static async updateWhereId({ id, data }: { id: number; data: { key: Prisma.InputJsonValue } }) {
    const credential = await prisma.credential.findUniqueOrThrow({ where: { id }, select: { type: true } });
    const updated = await prisma.credential.update({
      where: { id },
      data: buildCredentialUpdateData(credential.type, data.key as object),
    });
    return buildNonDelegationCredential(updated);
  }

  static async findPaymentCredentialByAppIdAndTeamId({
    appId,
    teamId,
  }: {
    appId: string | null;
    teamId: number;
  }) {
    const credential = await prisma.credential.findFirst({
      where: { teamId, appId },
      include: { app: true },
    });
    return buildNonDelegationCredential(credential);
  }

  static async findPaymentCredentialByAppIdAndUserId({
    appId,
    userId,
  }: {
    appId: string | null;
    userId: number;
  }) {
    const credential = await prisma.credential.findFirst({
      where: { userId, appId },
      include: { app: true },
    });
    return buildNonDelegationCredential(credential);
  }

  static async findPaymentCredentialByAppIdAndUserIdOrTeamId({
    appId,
    userId,
    teamId,
  }: {
    appId: string | null;
    userId: number;
    teamId?: number | null;
  }) {
    const idToSearchObject = teamId ? { teamId } : { userId };
    const credential = await prisma.credential.findFirst({
      where: { ...idToSearchObject, appId },
      include: { app: true },
    });
    return buildNonDelegationCredential(credential);
  }

  findByTeamIdAndSlugs({ teamId, slugs }: { teamId: number; slugs: string[] }) {
    return this.prismaClient.credential.findMany({
      where: {
        teamId,
        appId: {
          in: slugs,
        },
      },
      select: { ...safeCredentialSelect, team: { select: { name: true } } },
    });
  }

  findByIdAndTeamId({ id, teamId }: { id: number; teamId: number }) {
    return this.prismaClient.credential.findFirst({
      where: {
        id,
        teamId,
      },
      select: {
        ...safeCredentialSelect,
        app: {
          select: {
            slug: true,
          },
        },
      },
    });
  }

  async findByAppIdAndKeyValue({
    appId,
    keyPath,
    value,
    keyFields,
  }: {
    appId: string;
    keyPath: string[];
    value: Prisma.InputJsonValue;
    keyFields?: string[];
  }) {
    // Credential secrets are encrypted at rest, so JSON-path filtering must be
    // performed after decrypting server-side rather than querying the legacy
    // plaintext JSON column.
    const candidates = await this.prismaClient.credential.findMany({
      where: { appId },
      select: {
        ...safeCredentialSelect,
        key: true,
        encryptedKey: true,
        integrationAttributeSyncs: {
          select: {
            id: true,
            attributeSyncRule: { select: { id: true, rule: true } },
            syncFieldMappings: {
              select: {
                id: true,
                integrationFieldName: true,
                attributeId: true,
                enabled: true,
              },
            },
          },
        },
      },
    });

    const expected = JSON.stringify(value);
    for (const candidate of candidates) {
      const hydrated = buildNonDelegationCredential(candidate);
      const key = hydrated?.key as Record<string, unknown> | undefined;
      if (!key) continue;

      let actual: unknown = key;
      for (const segment of keyPath) {
        if (!actual || typeof actual !== "object" || !(segment in actual)) {
          actual = undefined;
          break;
        }
        actual = (actual as Record<string, unknown>)[segment];
      }
      if (JSON.stringify(actual) !== expected) continue;

      if (!keyFields) {
        const { key: _key, encryptedKey: _encryptedKey, ...safeCredential } = hydrated;
        return safeCredential;
      }

      const filteredKey = keyFields.reduce(
        (acc, field) => {
          if (field in key) acc[field] = key[field];
          return acc;
        },
        {} as Record<string, unknown>
      );
      const { encryptedKey: _encryptedKey, ...credentialWithoutEnvelope } = hydrated;
      return { ...credentialWithoutEnvelope, key: filteredKey };
    }

    return null;
  }
}
