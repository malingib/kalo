import { TRPCError } from "@trpc/server";
import { ProfileRepository } from "@kalo/features/profile/repositories/ProfileRepository";
import { getOrgUsernameFromEmail } from "@kalo/features/auth/signup/utils/getOrgUsernameFromEmail";
import { prisma } from "@kalo/prisma";
import { MembershipRole } from "@kalo/prisma/enums";
import type { TrpcSessionUser } from "../../../types";

type Options = {
  ctx: { user: NonNullable<TrpcSessionUser> };
  input: { teamId: number; email: string };
};

const assignTenantOwnerHandler = async ({ ctx, input }: Options) => {
  const email = input.email.trim().toLowerCase();
  return prisma.$transaction(async (tx) => {
    const team = await tx.team.findFirst({
      where: { id: input.teamId, isOrganization: true },
      select: {
        id: true,
        tenantLifecycleStatus: true,
        organizationSettings: { select: { orgAutoAcceptEmail: true } },
      },
    });
    if (!team) throw new TRPCError({ code: "NOT_FOUND", message: "Organisation not found." });

    const user = await tx.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } },
      select: { id: true, email: true, emailVerified: true, username: true, organizationId: true },
    });
    if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "No Kalo account was found for that email." });
    if (!user.emailVerified) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Verify the account email before assigning organisation ownership." });
    if (user.organizationId && user.organizationId !== team.id) {
      throw new TRPCError({ code: "CONFLICT", message: "That account is currently assigned to another organisation. Resolve its existing organisation membership before transferring ownership." });
    }

    const existingProfile = await tx.profile.findUnique({
      where: { userId_organizationId: { userId: user.id, organizationId: team.id } },
      select: { username: true },
    });
    const username = existingProfile?.username
      ?? user.username
      ?? getOrgUsernameFromEmail(user.email, team.organizationSettings?.orgAutoAcceptEmail ?? null);
    const usernameConflict = await tx.profile.findFirst({
      where: { organizationId: team.id, username, userId: { not: user.id } },
      select: { userId: true },
    });
    if (usernameConflict) {
      throw new TRPCError({ code: "CONFLICT", message: "The account's organisation username is already in use. Update the username before assigning ownership." });
    }

    await tx.membership.updateMany({
      where: { teamId: team.id, role: MembershipRole.OWNER, userId: { not: user.id } },
      data: { role: MembershipRole.ADMIN },
    });
    await tx.membership.upsert({
      where: { userId_teamId: { userId: user.id, teamId: team.id } },
      create: { userId: user.id, teamId: team.id, role: MembershipRole.OWNER, accepted: true },
      update: { role: MembershipRole.OWNER, accepted: true },
    });
    await tx.profile.upsert({
      where: { userId_organizationId: { userId: user.id, organizationId: team.id } },
      create: {
        uid: ProfileRepository.generateProfileUid(),
        userId: user.id,
        organizationId: team.id,
        username,
      },
      update: { username },
    });
    const [tenantVendorProfile, ownerVendorProfile] = await Promise.all([
      tx.vendorProfile.findUnique({ where: { teamId: team.id }, select: { id: true, userId: true } }),
      tx.vendorProfile.findUnique({ where: { userId: user.id }, select: { id: true, teamId: true } }),
    ]);
    if (ownerVendorProfile && ownerVendorProfile.id !== tenantVendorProfile?.id && ownerVendorProfile.teamId) {
      throw new TRPCError({ code: "CONFLICT", message: "The account's business profile is already attached to another organisation." });
    }
    if (tenantVendorProfile) {
      if (ownerVendorProfile && ownerVendorProfile.id !== tenantVendorProfile.id) {
        throw new TRPCError({ code: "CONFLICT", message: "The selected owner has a separate personal business profile. Resolve it before transferring tenant ownership." });
      }
      await tx.vendorProfile.update({ where: { id: tenantVendorProfile.id }, data: { userId: user.id } });
      if (tenantVendorProfile.userId !== user.id) {
        // Keep the tenant's legacy vendor-plan subscription with the business
        // when its owner changes; personal username subscriptions stay put.
        await tx.mPesaSubscription.updateMany({
          where: { userId: tenantVendorProfile.userId, subscriptionType: "VENDOR" },
          data: { userId: user.id },
        });
      }
    } else if (ownerVendorProfile) {
      await tx.vendorProfile.update({ where: { id: ownerVendorProfile.id }, data: { teamId: team.id } });
    } else {
      await tx.vendorProfile.create({ data: { userId: user.id, teamId: team.id } });
    }

    await tx.user.update({
      where: { id: user.id },
      data: { organizationId: team.id },
    });
    await tx.tenantLifecycleAudit.create({
      data: {
        teamId: team.id,
        fromStatus: team.tenantLifecycleStatus,
        toStatus: team.tenantLifecycleStatus,
        action: "OWNER_ASSIGNED",
        reason: `Organisation owner assigned to ${email}`,
        actorUserId: ctx.user.id,
      },
    });

    return { success: true, teamId: team.id, owner: { userId: user.id, email: user.email } };
  });
};

export default assignTenantOwnerHandler;
