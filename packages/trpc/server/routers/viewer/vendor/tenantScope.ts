import { TRPCError } from "@trpc/server";

import prisma from "@kalo/prisma";
import type { TRPCAuthedContext } from "../../../procedures/authedProcedure";

/** Resolve the active vendor tenant without allowing suspended organisations to fall back to personal data. */
export const getVendorTenantScope = async (ctx: TRPCAuthedContext) => {
  const organizationId = ctx.user.organizationId;
  let teamId: number | null = null;
  if (organizationId) {
    const organization = await prisma.team.findUnique({
      where: { id: organizationId },
      select: { id: true, isOrganization: true, tenantLifecycleStatus: true },
    });
    if (organization?.isOrganization) {
      if (organization.tenantLifecycleStatus !== "ACTIVE") {
        throw new TRPCError({ code: "FORBIDDEN", message: "This organisation is suspended or archived." });
      }
      const membership = await prisma.membership.findFirst({
        where: { userId: ctx.user.id, teamId: organizationId, accepted: true },
        select: { teamId: true },
      });
      if (!membership) throw new TRPCError({ code: "FORBIDDEN", message: "Accepted organisation membership is required." });
      teamId = membership.teamId;
    }
  }

  const profile = teamId
    ? await prisma.vendorProfile.findUnique({ where: { teamId }, select: { userId: true, teamId: true, planSlug: true, isApproved: true, isActive: true } })
    : await prisma.vendorProfile.findUnique({ where: { userId: ctx.user.id }, select: { userId: true, teamId: true, planSlug: true, isApproved: true, isActive: true } });
  if (!profile || !profile.isApproved || !profile.isActive || (teamId && profile.teamId !== teamId)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "An active, approved vendor account is required." });
  }
  return { teamId, vendorUserId: profile.userId, planSlug: profile.planSlug };
};
