import prisma from "@kalo/prisma";

export async function getOrganizationDomainContext(hostHeader?: string | string[]) {
  const rawHost = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const host = rawHost?.split(":")[0]?.trim().toLowerCase();
  if (!host) return null;

  const registration = await prisma.organizationDomain.findUnique({
    where: { domain: host },
    select: {
      status: true,
      team: {
        select: {
          slug: true,
          tenantLifecycleStatus: true,
        },
      },
    },
  });
  if (!registration?.team.slug) return null;

  return {
    slug: registration.team.slug,
    domainStatus: registration.status,
    tenantLifecycleStatus: registration.team.tenantLifecycleStatus,
  };
}
