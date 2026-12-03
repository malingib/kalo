import { APPS_TYPE_ID_MAPPING } from "@kalo/platform-constants";
import {
  buildCredentialCreateData,
  buildCredentialUpdateData,
  buildNonDelegationCredential,
  buildNonDelegationCredentials,
  credentialForCalendarServiceSelect,
} from "@kalo/platform-libraries";
import type { Prisma } from "@kalo/prisma/client";
import { Injectable } from "@nestjs/common";
import { PrismaReadService } from "@/modules/prisma/prisma-read.service";
import { PrismaWriteService } from "@/modules/prisma/prisma-write.service";

@Injectable()
export class CredentialsRepository {
  constructor(
    private readonly dbRead: PrismaReadService,
    private readonly dbWrite: PrismaWriteService
  ) {}

  async upsertUserAppCredential(
    type: keyof typeof APPS_TYPE_ID_MAPPING,
    key: Prisma.InputJsonValue,
    userId: number,
    credentialId?: number | null
  ) {
    if (credentialId) {
      const existing = await this.dbWrite.prisma.credential.findFirst({
        where: { id: credentialId, userId, type },
        select: { id: true },
      });
      if (!existing) throw new Error("Credential not found for this user");
      const updated = await this.dbWrite.prisma.credential.update({
        where: { id: existing.id },
        data: { ...buildCredentialUpdateData(type, key as object), invalid: false },
      });
      return buildNonDelegationCredential(updated);
    }

    const created = await this.dbWrite.prisma.credential.create({
      data: buildCredentialCreateData({
        type,
        key: key as object,
        userId,
        appId: APPS_TYPE_ID_MAPPING[type],
      }),
    });
    return buildNonDelegationCredential(created);
  }

  async upsertTeamAppCredential(
    type: keyof typeof APPS_TYPE_ID_MAPPING,
    key: Prisma.InputJsonValue,
    teamId: number,
    credentialId?: number | null
  ) {
    if (credentialId) {
      const existing = await this.dbWrite.prisma.credential.findFirst({
        where: { id: credentialId, teamId, type },
        select: { id: true },
      });
      if (!existing) throw new Error("Credential not found for this team");
      const updated = await this.dbWrite.prisma.credential.update({
        where: { id: existing.id },
        data: { ...buildCredentialUpdateData(type, key as object), invalid: false },
      });
      return buildNonDelegationCredential(updated);
    }

    const created = await this.dbWrite.prisma.credential.create({
      data: buildCredentialCreateData({
        type,
        key: key as object,
        teamId,
        appId: APPS_TYPE_ID_MAPPING[type],
      }),
    });
    return buildNonDelegationCredential(created);
  }

  async findCredentialByTypeAndUserId(type: string, userId: number) {
    const credential = await this.dbWrite.prisma.credential.findFirst({ where: { type, userId } });
    return buildNonDelegationCredential(credential);
  }

  /** Find a user's credential by type with delegation info (for unified calendar API). */
  async findCredentialWithDelegationByTypeAndUserId(type: string, userId: number) {
    const credential = await this.dbRead.prisma.credential.findFirst({
      where: { type, userId },
      select: {
        id: true,
        type: true,
        key: true,
        encryptedKey: true,
        invalid: true,
        delegationCredentialId: true,
        user: { select: { email: true } },
      },
    });
    return buildNonDelegationCredential(credential);
  }

  async findAllCredentialsByTypeAndUserId(type: string, userId: number) {
    const credentials = await this.dbWrite.prisma.credential.findMany({ where: { type, userId } });
    return buildNonDelegationCredentials(credentials);
  }

  async findCredentialByTypeAndTeamId(type: string, teamId: number) {
    const credential = await this.dbWrite.prisma.credential.findFirst({ where: { type, teamId } });
    return buildNonDelegationCredential(credential);
  }

  async findAllCredentialsByTypeAndTeamId(type: string, teamId: number) {
    const credentials = await this.dbWrite.prisma.credential.findMany({ where: { type, teamId } });
    return buildNonDelegationCredentials(credentials);
  }

  async getAllUserCredentialsByTypeAndId(type: string, userId: number) {
    const credentials = await this.dbRead.prisma.credential.findMany({ where: { type, userId } });
    return buildNonDelegationCredentials(credentials);
  }

  async getUserCredentialsByIds(userId: number, credentialIds: number[]) {
    const credentials = await this.dbRead.prisma.credential.findMany({
      where: {
        id: { in: credentialIds },
        userId,
      },
      select: {
        id: true,
        type: true,
        key: true,
        encryptedKey: true,
        userId: true,
        teamId: true,
        appId: true,
        invalid: true,
        user: { select: { email: true } },
      },
    });
    return buildNonDelegationCredentials(credentials);
  }

  async getAllUserCredentialsById(userId: number) {
    const credentials = await this.dbRead.prisma.credential.findMany({
      where: { userId },
      select: credentialForCalendarServiceSelect,
      orderBy: { id: "asc" },
    });
    return buildNonDelegationCredentials(credentials);
  }

  async getUserCredentialById(userId: number, credentialId: number, type: string) {
    const credential = await this.dbRead.prisma.credential.findUnique({
      where: { userId, type, id: credentialId },
      select: {
        id: true,
        type: true,
        key: true,
        encryptedKey: true,
        userId: true,
        teamId: true,
        appId: true,
        invalid: true,
        user: { select: { email: true } },
      },
    });
    return buildNonDelegationCredential(credential);
  }

  /** Find a user's credential by id only (for connection-scoped API). */
  async findCredentialByIdAndUserId(credentialId: number, userId: number) {
    const credential = await this.dbRead.prisma.credential.findFirst({
      where: { id: credentialId, userId },
      select: {
        id: true,
        type: true,
        key: true,
        encryptedKey: true,
        invalid: true,
        delegationCredentialId: true,
        user: { select: { email: true } },
      },
    });
    return buildNonDelegationCredential(credential);
  }

  async deleteUserCredentialById(userId: number, credentialId: number) {
    return await this.dbWrite.prisma.credential.delete({
      where: { id: credentialId, userId },
    });
  }
}

export type CredentialsWithUserEmail = Awaited<
  ReturnType<typeof CredentialsRepository.prototype.getUserCredentialsByIds>
>;
