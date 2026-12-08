import prisma from "@kalo/prisma";

/** Resolve an active, verified custom hostname to its owning organisation slug. */
export async function getOrganizationSlugForDomain(hostHeader?: string | string[]) {
  const rawHost = Array.isArray(hostHeader) ? hostHeader[0] : hostHeader;
  const host = rawHost?.split(":")[0]?.trim().toLowerCase().replace(/^www\./, "");
  if (!host) return null;

  const registration = await prisma.organizationDomain.findFirst({
    where: {
      domain: host,
      status: "ACTIVE",
      team: {
        isOrganization: true,
        tenantLifecycleStatus: "ACTIVE",
      },
    },
    select: {
      team: { select: { slug: true } },
    },
  });

  return registration?.team.slug ?? null;
}
