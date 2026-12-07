import { prisma } from "@kalo/prisma";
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

  return prisma.$transaction(async (tx) => {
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

    await tx.$executeRaw`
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
};

export default transitionTenantLifecycleHandler;
