import { TRPCError } from "@trpc/server";
import { prisma } from "@kalo/prisma";
import type { TrpcSessionUser } from "../../../types";
import type { TSetTenantApprovalSchema } from "./tenantApproval.schema";

type Options = { ctx: { user: NonNullable<TrpcSessionUser> }; input: TSetTenantApprovalSchema };

const setTenantApprovalHandler = async ({ ctx, input }: Options) => {
  return prisma.$transaction(async (tx) => {
    const tenant = await tx.team.findFirst({
      where: { id: input.teamId, isOrganization: true },
      select: { id: true, tenantLifecycleStatus: true },
    });
    if (!tenant) throw new TRPCError({ code: "NOT_FOUND", message: "Organisation not found." });

    const profile = await tx.vendorProfile.findUnique({
      where: { teamId: tenant.id },
      select: { id: true, isApproved: true },
    });
    if (!profile) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The tenant business profile has not been provisioned." });
    if (profile.isApproved === input.approved) return { success: true, approved: profile.isApproved, changed: false };

    await tx.vendorProfile.update({ where: { id: profile.id }, data: { isApproved: input.approved } });
    await tx.tenantLifecycleAudit.create({
      data: {
        teamId: tenant.id,
        fromStatus: tenant.tenantLifecycleStatus,
        toStatus: tenant.tenantLifecycleStatus,
        action: input.approved ? "TENANT_BOOKING_APPROVED" : "TENANT_BOOKING_APPROVAL_REVOKED",
        reason: input.reason,
        actorUserId: ctx.user.id,
      },
    });
    return { success: true, approved: input.approved, changed: true };
  });
};

export default setTenantApprovalHandler;
