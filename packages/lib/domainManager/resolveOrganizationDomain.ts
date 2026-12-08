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
          isOrganization: true,
          tenantLifecycleStatus: true,
        },
      },
    },
  });
  if (!registration?.team.isOrganization || !registration.team.slug) return null;

  return {
    slug: registration.team.slug,
    domainStatus: registration.status,
    tenantLifecycleStatus: registration.team.tenantLifecycleStatus,
  };
}

/** Resolve only verified, active custom domains belonging to active tenants. */
export async function getOrganizationSlugForDomain(hostHeader?: string | string[]) {
  const context = await getOrganizationDomainContext(hostHeader);
  if (!context || context.domainStatus !== "ACTIVE" || context.tenantLifecycleStatus !== "ACTIVE") return null;
  return context.slug;
}
