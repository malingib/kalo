import { prisma } from "@kalo/prisma";
import type { TrpcSessionUser } from "../../../types";
import type { z } from "zod";
import type { ZGetTenantLifecycleAuditSchema } from "./tenantLifecycle.schema";

type Options = {
  ctx: { user: NonNullable<TrpcSessionUser> };
  input: z.infer<typeof ZGetTenantLifecycleAuditSchema>;
};

const getTenantLifecycleAuditHandler = async ({ input }: Options) => {
  const tenant = await prisma.team.findFirst({
    where: { id: input.teamId, isOrganization: true },
    select: { id: true },
  });
  if (!tenant) return [];

  return prisma.$queryRaw<Array<{
    id: string;
    fromStatus: string | null;
    toStatus: string;
    action: string;
    reason: string | null;
    actorUserId: number;
    createdAt: Date;
  }>>`
    SELECT "id", "fromStatus"::TEXT AS "fromStatus",
           "toStatus"::TEXT AS "toStatus", "action", "reason",
           "actorUserId", "createdAt"
    FROM "TenantLifecycleAudit"
    WHERE "teamId" = ${input.teamId}
    ORDER BY "createdAt" DESC
    LIMIT ${input.limit}
  `;
};

export default getTenantLifecycleAuditHandler;
