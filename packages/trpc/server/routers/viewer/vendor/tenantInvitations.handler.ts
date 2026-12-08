import { randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { ProfileRepository } from "@kalo/features/profile/repositories/ProfileRepository";
import { getOrgUsernameFromEmail } from "@kalo/features/auth/signup/utils/getOrgUsernameFromEmail";
import TenantInvitationEmail from "@kalo/emails/templates/tenant-invitation";
import { WEBAPP_URL } from "@kalo/lib/constants";
import prisma from "@kalo/prisma";
import type { TRPCAuthedContext } from "../../../procedures/authedProcedure";
import { assertTenantProfileAdmin, getActiveTenantTeamId } from "./vendorProfile.handler";
import type { MembershipRole } from "@kalo/prisma/enums";

const INVITE_PREFIX = "kalo-tenant-invite:";
type Ctx = { ctx: TRPCAuthedContext };

export const listTenantStaffHandler = async ({ ctx }: Ctx) => {
  const teamId = await getActiveTenantTeamId(ctx);
  if (!teamId) throw new TRPCError({ code: "FORBIDDEN", message: "Select an organisation workspace first." });
  assertTenantProfileAdmin(ctx, teamId);
  const [members, invitations] = await Promise.all([
    prisma.membership.findMany({
      where: { teamId },
      select: { id: true, role: true, accepted: true, createdAt: true, user: { select: { id: true, name: true, email: true } } },
      orderBy: [{ accepted: "desc" }, { createdAt: "asc" }],
    }),
    prisma.verificationToken.findMany({
      where: { teamId, identifier: { startsWith: INVITE_PREFIX }, expires: { gt: new Date() } },
      select: { id: true, identifier: true, expires: true },
      orderBy: { expires: "asc" },
    }),
  ]);
  return {
    members,
    invitations: invitations.map((invite) => {
      const [email, role] = invite.identifier.slice(INVITE_PREFIX.length).split(":");
      return { id: invite.id, email, role, expires: invite.expires };
    }),
  };
};

export const inviteTenantStaffHandler = async ({ ctx, input }: Ctx & { input: { email: string; role: "ADMIN" | "MEMBER" } }) => {
  const teamId = await getActiveTenantTeamId(ctx);
  if (!teamId) throw new TRPCError({ code: "FORBIDDEN", message: "Select an organisation workspace first." });
  assertTenantProfileAdmin(ctx, teamId);
  const email = input.email.trim().toLowerCase();
  const team = await prisma.team.findFirst({
    where: { id: teamId, isOrganization: true, tenantLifecycleStatus: "ACTIVE" },
    select: { id: true, name: true },
  });
  if (!team) throw new TRPCError({ code: "FORBIDDEN", message: "This organisation is not accepting invitations." });
  const existingUser = await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true } });
  if (existingUser) {
    const membership = await prisma.membership.findUnique({ where: { userId_teamId: { userId: existingUser.id, teamId } }, select: { accepted: true } });
    if (membership?.accepted) throw new TRPCError({ code: "CONFLICT", message: "This account is already a member of the organisation." });
  }
  const identifier = `${INVITE_PREFIX}${email}:${input.role}`;
  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await prisma.$transaction(async (tx) => {
    await tx.verificationToken.deleteMany({ where: { teamId, identifier } });
    await tx.verificationToken.create({ data: { teamId, identifier, token, expires } });
    await tx.tenantLifecycleAudit.create({
      data: { teamId, fromStatus: "ACTIVE", toStatus: "ACTIVE", action: "STAFF_INVITED", reason: `${email} invited as ${input.role}`, actorUserId: ctx.user.id },
    });
  });
  const inviteUrl = `${WEBAPP_URL}/invite/tenant?token=${token}`;
  const delivery = await new TenantInvitationEmail({ email, organizationName: team.name, inviteUrl, teamId }).sendEmail();
  if (delivery !== "sent") {
    await prisma.$transaction(async (tx) => {
      await tx.verificationToken.deleteMany({ where: { teamId, token } });
      await tx.tenantLifecycleAudit.create({
        data: { teamId, fromStatus: "ACTIVE", toStatus: "ACTIVE", action: "STAFF_INVITATION_FAILED", reason: `Invitation email could not be delivered to ${email}`, actorUserId: ctx.user.id },
      });
    });
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The invitation could not be delivered. Check tenant or platform SMTP settings and try again." });
  }
  return { success: true, email, role: input.role, expires };
};

export const acceptTenantInviteHandler = async ({ ctx, input }: Ctx & { input: { token: string } }) => {
  const invite = await prisma.verificationToken.findUnique({ where: { token: input.token }, select: { id: true, teamId: true, identifier: true, expires: true } });
  if (!invite?.teamId || !invite.identifier.startsWith(INVITE_PREFIX) || invite.expires <= new Date()) {
    throw new TRPCError({ code: "NOT_FOUND", message: "This invitation is invalid or has expired." });
  }
  const [email, role] = invite.identifier.slice(INVITE_PREFIX.length).split(":");
  if (!email || (role !== "ADMIN" && role !== "MEMBER")) throw new TRPCError({ code: "BAD_REQUEST", message: "This invitation is malformed." });
  if (ctx.user.email?.toLowerCase() !== email.toLowerCase()) throw new TRPCError({ code: "FORBIDDEN", message: "Sign in with the email address that received this invitation." });

  return prisma.$transaction(async (tx) => {
    const team = await tx.team.findFirst({
      where: { id: invite.teamId!, isOrganization: true, tenantLifecycleStatus: "ACTIVE" },
      select: { id: true, name: true, slug: true, organizationSettings: { select: { orgAutoAcceptEmail: true } } },
    });
    if (!team) throw new TRPCError({ code: "FORBIDDEN", message: "This organisation is suspended or archived and cannot accept members." });
    const user = await tx.user.findUnique({ where: { id: ctx.user.id }, select: { id: true, email: true, username: true, organizationId: true } });
    if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Account not found." });
    if (user.organizationId && user.organizationId !== team.id) throw new TRPCError({ code: "CONFLICT", message: "Your account is already assigned to another organisation." });
    const username = user.username || getOrgUsernameFromEmail(user.email, team.organizationSettings?.orgAutoAcceptEmail ?? null);
    await tx.membership.upsert({
      where: { userId_teamId: { userId: user.id, teamId: team.id } },
      create: { userId: user.id, teamId: team.id, role: role as MembershipRole, accepted: true },
      update: { role: role as MembershipRole, accepted: true },
    });
    await tx.profile.upsert({
      where: { userId_organizationId: { userId: user.id, organizationId: team.id } },
      create: { uid: ProfileRepository.generateProfileUid(), userId: user.id, organizationId: team.id, username },
      update: { username },
    });
    await tx.user.update({ where: { id: user.id }, data: { organizationId: team.id } });
    await tx.verificationToken.delete({ where: { id: invite.id } });
    await tx.tenantLifecycleAudit.create({
      data: { teamId: team.id, fromStatus: "ACTIVE", toStatus: "ACTIVE", action: "STAFF_JOINED", reason: `${user.email} accepted invitation as ${role}`, actorUserId: user.id },
    });
    return { success: true, team: { id: team.id, name: team.name, slug: team.slug }, role };
  });
};
