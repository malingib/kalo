import { TRPCError } from "@trpc/server";
import { deleteDomain } from "@kalo/lib/domainManager/deploymentServices/vercel";
import { prisma } from "@kalo/prisma";
import type { TrpcSessionUser } from "../../../types";
import type { TRetryTenantDomainCleanupSchema } from "./retryTenantDomainCleanup.schema";

type Options = { ctx: { user: NonNullable<TrpcSessionUser> }; input: TRetryTenantDomainCleanupSchema };

const retryTenantDomainCleanupHandler = async ({ ctx, input }: Options) => {
  const tenant = await prisma.team.findFirst({
    where: { id: input.teamId, isOrganization: true },
    select: { id: true, tenantLifecycleStatus: true },
  });
  if (!tenant) throw new TRPCError({ code: "NOT_FOUND", message: "Organisation not found." });
  if (tenant.tenantLifecycleStatus !== "ARCHIVED") {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Domain cleanup retries are only available for archived organisations." });
  }

  const domains = await prisma.organizationDomain.findMany({
    where: { teamId: tenant.id, status: { not: "REMOVED" } },
    select: { id: true, domain: true },
    orderBy: { createdAt: "asc" },
  });
  let removed = 0;
  const failures: string[] = [];
  for (const domain of domains) {
    try {
      if (!(await deleteDomain(domain.domain))) throw new Error("Hosting provider did not confirm domain removal");
      await prisma.organizationDomain.update({
        where: { id: domain.id },
        data: { status: "REMOVED", isPrimary: false, lastError: null },
      });
      removed++;
    } catch {
      failures.push(domain.domain);
      await prisma.organizationDomain.update({
        where: { id: domain.id },
        data: { status: "FAILED", isPrimary: false, lastError: "Archived tenant domain cleanup retry failed." },
      });
    }
  }

  await prisma.tenantLifecycleAudit.create({
    data: {
      teamId: tenant.id,
      fromStatus: tenant.tenantLifecycleStatus,
      toStatus: tenant.tenantLifecycleStatus,
      action: "ARCHIVED_DOMAIN_CLEANUP_RETRIED",
      reason: "Attempted " + domains.length + " domains; removed " + removed + "; failed " + failures.length + ".",
      actorUserId: ctx.user.id,
    },
  });
  return { attempted: domains.length, removed, failed: failures };
};

export default retryTenantDomainCleanupHandler;
