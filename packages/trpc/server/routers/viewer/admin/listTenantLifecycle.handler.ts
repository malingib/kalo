import { prisma } from "@kalo/prisma";
import type { TrpcSessionUser } from "../../../types";
import type { TListTenantLifecycleSchema } from "./listTenantLifecycle.schema";

type Options = {
  ctx: { user: NonNullable<TrpcSessionUser> };
  input: TListTenantLifecycleSchema;
};

const listTenantLifecycleHandler = async ({ input }: Options) => {
  return prisma.team.findMany({
    where: {
      isOrganization: true,
      ...(input.status !== "ALL" ? { tenantLifecycleStatus: input.status } : {}),
      ...(input.search
        ? {
            OR: [
              { name: { contains: input.search, mode: "insensitive" } },
              { slug: { contains: input.search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      slug: true,
      tenantLifecycleStatus: true,
      tenantSuspendedAt: true,
      tenantSuspensionReason: true,
      tenantArchivedAt: true,
      members: {
        where: { accepted: true, role: "OWNER" },
        select: { user: { select: { id: true, name: true, email: true } } },
      },
      organizationDomains: {
        where: { status: { not: "REMOVED" } },
        select: { domain: true, status: true, isPrimary: true },
        orderBy: { isPrimary: "desc" },
      },
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
};

export default listTenantLifecycleHandler;
