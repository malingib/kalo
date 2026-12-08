import { prisma } from "@kalo/prisma";
import { deleteDomain as detachVercelDomain } from "@kalo/lib/domainManager/deploymentServices/vercel";
import { TRPCError } from "@trpc/server";
import type { TrpcSessionUser } from "../../../types";
import type { TTransitionTenantLifecycleSchema } from "./tenantLifecycle.schema";

type Options = {
  ctx: { user: NonNullable<TrpcSessionUser> };
  input: TTransitionTenantLifecycleSchema;
};

const transitionTenantLifecycleHandler = async ({ ctx, input }: Options) => {
  const actorUserId = ctx.user.id;
  const targetStatus = input.action === "RESTORE" ? "ACTIVE" : input.action === "SUSPEND" ? "SUSPENDED" : "ARCHIVED";

  const transition = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ id: number; tenantLifecycleStatus: string }>>`
      SELECT "id", "tenantLifecycleStatus"::TEXT AS "tenantLifecycleStatus"
      FROM "Team"
      WHERE "id" = ${input.teamId} AND "isOrganization" = TRUE
      FOR UPDATE
    `;

    const tenant = rows[0];
    if (!tenant) throw new TRPCError({ code: "NOT_FOUND", message: "Organization not found." });

    const current = tenant.tenantLifecycleStatus;
    const allowed =
      (input.action === "SUSPEND" && current === "ACTIVE") ||
      (input.action === "ARCHIVE" && current !== "ARCHIVED") ||
      (input.action === "RESTORE" && current !== "ACTIVE");

    if (!allowed) {
      throw new TRPCError({
        code: "CONFLICT",
        message: `Cannot ${input.action.toLowerCase()} an organization in the ${current.toLowerCase()} state.`,
      });
    }

    await tx.$queryRaw`
      SELECT set_config('app.tenant_actor_user_id', ${String(actorUserId)}, TRUE),
             set_config('app.tenant_lifecycle_reason', ${input.reason ?? ""}, TRUE)
    `;

    await tx.$executeRaw`
      UPDATE "Team"
      SET "tenantLifecycleStatus" = ${targetStatus}::"TenantLifecycleStatus",
          "tenantSuspendedAt" = CASE WHEN ${input.action} = 'SUSPEND' THEN CURRENT_TIMESTAMP
                                     WHEN ${input.action} = 'RESTORE' THEN NULL
                                     ELSE "tenantSuspendedAt" END,
          "tenantSuspendedBy" = CASE WHEN ${input.action} = 'SUSPEND' THEN ${actorUserId}
                                     WHEN ${input.action} = 'RESTORE' THEN NULL
                                     ELSE "tenantSuspendedBy" END,
          "tenantSuspensionReason" = CASE WHEN ${input.action} = 'SUSPEND' THEN ${input.reason ?? null}
                                          WHEN ${input.action} = 'RESTORE' THEN NULL
                                          ELSE "tenantSuspensionReason" END,
          "tenantArchivedAt" = CASE WHEN ${input.action} = 'ARCHIVE' THEN CURRENT_TIMESTAMP
                                    WHEN ${input.action} = 'RESTORE' THEN NULL
                                    ELSE "tenantArchivedAt" END,
          "tenantArchivedBy" = CASE WHEN ${input.action} = 'ARCHIVE' THEN ${actorUserId}
                                    WHEN ${input.action} = 'RESTORE' THEN NULL
                                    ELSE "tenantArchivedBy" END,
          "tenantRestoredAt" = CASE WHEN ${input.action} = 'RESTORE' THEN CURRENT_TIMESTAMP
                                    ELSE "tenantRestoredAt" END,
          "tenantRestoredBy" = CASE WHEN ${input.action} = 'RESTORE' THEN ${actorUserId}
                                    ELSE "tenantRestoredBy" END
      WHERE "id" = ${input.teamId} AND "isOrganization" = TRUE
    `;

    return {
      success: true,
      teamId: input.teamId,
      previousStatus: current,
      status: targetStatus,
      action: input.action,
    };
  });

  if (input.action === "ARCHIVE") {
    const domains = await prisma.organizationDomain.findMany({
      where: { teamId: input.teamId, status: { in: ["ACTIVE", "VERIFIED"] } },
      select: { id: true, domain: true },
    });
    for (const domain of domains) {
      try {
        const removed = await detachVercelDomain(domain.domain);
        if (!removed) throw new Error("Hosting provider did not confirm domain removal");
        await prisma.organizationDomain.update({
          where: { id: domain.id },
          data: { status: "REMOVED", isPrimary: false, lastError: null },
        });
      } catch {
        // Archived tenants stay inaccessible even if external domain cleanup fails.
        // Keep a visible failure record for a platform operator to reconcile.
        await prisma.organizationDomain.update({
          where: { id: domain.id },
          data: { status: "FAILED", isPrimary: false, lastError: "Tenant archived; hosting provider domain cleanup failed." },
        });
      }
    }
    return { ...transition, domainCleanup: { attempted: domains.length } };
  }

  return transition;
};

export default transitionTenantLifecycleHandler;
