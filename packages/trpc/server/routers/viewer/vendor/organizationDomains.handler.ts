import { createHash, randomBytes } from "node:crypto";
import { resolve4, resolveCname, resolveTxt } from "node:dns/promises";
import { TRPCError } from "@trpc/server";
import prisma from "@kalo/prisma";
import { createDomain as attachVercelDomain, deleteDomain as detachVercelDomain } from "@kalo/lib/domainManager/deploymentServices/vercel";
import type { TRPCAuthedContext } from "../../../procedures/authedProcedure";
import { assertTenantProfileAdmin, getActiveTenantTeamId } from "./vendorProfile.handler";

type Ctx = { ctx: TRPCAuthedContext };
type DomainInput = Ctx & { input: { domain: string } };
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const auditDomainChange = async (teamId: number, actorUserId: number, action: string, domain: string) => {
  await prisma.tenantLifecycleAudit.create({
    data: {
      teamId,
      fromStatus: "ACTIVE",
      toStatus: "ACTIVE",
      action,
      reason: `Domain ${domain}: ${action.toLowerCase().replaceAll("_", " ")}`,
      actorUserId,
    },
  });
};

export async function isVercelDomainRouted(domain: string): Promise<boolean> {
  const [addresses, aliases] = await Promise.allSettled([resolve4(domain), resolveCname(domain)]);
  const hasVercelARecord = addresses.status === "fulfilled" && addresses.value.includes("76.76.21.21");
  const hasVercelCname = aliases.status === "fulfilled" && aliases.value.some(
    (alias) => alias.replace(/\\.$/, "").toLowerCase() === "cname.vercel-dns.com"
  );
  return hasVercelARecord || hasVercelCname;
}

const getTeamId = async (ctx: TRPCAuthedContext) => {
  const teamId = await getActiveTenantTeamId(ctx);
  if (!teamId) throw new TRPCError({ code: "FORBIDDEN", message: "Custom domains require an organisation workspace." });
  assertTenantProfileAdmin(ctx, teamId);
  return teamId;
};

export const listOrganizationDomainsHandler = async ({ ctx }: Ctx) => {
  const teamId = await getTeamId(ctx);
  return prisma.organizationDomain.findMany({
    where: { teamId, status: { not: "REMOVED" } },
    select: { id: true, domain: true, status: true, isPrimary: true, verifiedAt: true, activatedAt: true, lastError: true, createdAt: true },
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
  });
};

export const registerOrganizationDomainHandler = async ({ ctx, input }: DomainInput) => {
  const teamId = await getTeamId(ctx);
  const domain = input.domain.trim().toLowerCase();
  const platformHost = process.env.NEXT_PUBLIC_WEBAPP_URL ? new URL(process.env.NEXT_PUBLIC_WEBAPP_URL).hostname.toLowerCase() : null;
  if (platformHost && (domain === platformHost || domain.endsWith("." + platformHost))) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Use a domain you control, not a Kalo platform hostname." });
  }
  const existing = await prisma.organizationDomain.findUnique({ where: { domain }, select: { teamId: true, status: true } });
  if (existing && existing.teamId !== teamId) {
    throw new TRPCError({ code: "CONFLICT", message: "This domain is already registered to another workspace." });
  }
  if (existing?.status === "ACTIVE") {
    throw new TRPCError({ code: "CONFLICT", message: "This domain is already verified and connected to this workspace." });
  }
  const token = randomBytes(32).toString("hex");
  const record = await prisma.organizationDomain.upsert({
    where: { domain },
    create: { teamId, domain, verificationTokenHash: hashToken(token), status: "PENDING_VERIFICATION" },
    update: { verificationTokenHash: hashToken(token), status: "PENDING_VERIFICATION", verifiedAt: null, activatedAt: null, lastError: null },
    select: { id: true, domain: true, status: true },
  });
  await auditDomainChange(teamId, ctx.user.id, "DOMAIN_REGISTERED", domain);
  return {
    ...record,
    verification: { type: "TXT", name: "_kalo-verification." + domain, value: token },
    dnsRecord: { type: "A (apex) / CNAME (subdomain)", value: "76.76.21.21 (apex) or cname.vercel-dns.com (subdomain)" },
  };
};

export const verifyOrganizationDomainHandler = async ({ ctx, input }: DomainInput) => {
  const teamId = await getTeamId(ctx);
  const domain = input.domain.trim().toLowerCase();
  const record = await prisma.organizationDomain.findFirst({
    where: { teamId, domain, status: { in: ["PENDING_VERIFICATION", "FAILED", "VERIFIED"] } },
    select: { id: true, verificationTokenHash: true, status: true },
  });
  if (!record) throw new TRPCError({ code: "NOT_FOUND", message: "Domain registration was not found." });
  if (record.status !== "VERIFIED") {
    let values: string[] = [];
    try {
      values = (await resolveTxt("_kalo-verification." + domain)).map((chunks) => chunks.join(""));
    } catch {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The verification TXT record was not found yet. Check DNS and try again." });
    }
    if (!values.some((value) => hashToken(value) === record.verificationTokenHash)) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "The TXT record does not match the token issued for this workspace." });
    }
    await prisma.organizationDomain.update({
      where: { id: record.id },
      data: { status: "VERIFIED", verifiedAt: new Date(), lastError: null },
    });
    await auditDomainChange(teamId, ctx.user.id, "DOMAIN_OWNERSHIP_VERIFIED", domain);
  }
  if (!(await isVercelDomainRouted(domain))) {
    await prisma.organizationDomain.update({
      where: { id: record.id },
      data: { status: "VERIFIED", lastError: "Ownership verified. Point the apex A record to 76.76.21.21 or the subdomain CNAME to cname.vercel-dns.com, then retry." },
    });
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Domain ownership is verified, but DNS is not yet pointing to Kalo. Configure the Vercel A or CNAME record and retry." });
  }
  try {
    if (!(await attachVercelDomain(domain))) throw new Error("Hosting provider did not confirm project attachment");
    const activated = await prisma.organizationDomain.update({
      where: { id: record.id },
      data: { status: "ACTIVE", activatedAt: new Date(), lastError: null },
      select: { id: true, domain: true, status: true, isPrimary: true, verifiedAt: true, activatedAt: true },
    });
    await auditDomainChange(teamId, ctx.user.id, "DOMAIN_ROUTED", domain);
    return activated;
  } catch {
    await prisma.organizationDomain.update({
      where: { id: record.id },
      data: { status: "VERIFIED", lastError: "Ownership verified; hosting project attachment failed. Retry after checking provider configuration." },
    });
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Ownership was verified, but the domain could not be attached to the hosting project." });
  }
};

export const setPrimaryOrganizationDomainHandler = async ({ ctx, input }: DomainInput) => {
  const teamId = await getTeamId(ctx);
  const domain = input.domain.trim().toLowerCase();
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('kalo:domain-primary'), ${teamId})`;
    const target = await tx.organizationDomain.findFirst({ where: { teamId, domain, status: "ACTIVE" }, select: { id: true } });
    if (!target) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Only an active verified domain can be made primary." });
    await tx.organizationDomain.updateMany({ where: { teamId }, data: { isPrimary: false } });
    const updated = await tx.organizationDomain.update({
      where: { id: target.id },
      data: { isPrimary: true },
      select: { id: true, domain: true, status: true, isPrimary: true },
    });
    await tx.tenantLifecycleAudit.create({
      data: {
        teamId,
        fromStatus: "ACTIVE",
        toStatus: "ACTIVE",
        action: "PRIMARY_DOMAIN_CHANGED",
        reason: `Primary domain set to ${domain}`,
        actorUserId: ctx.user.id,
      },
    });
    return updated;
  });
};

export const removeOrganizationDomainHandler = async ({ ctx, input }: DomainInput) => {
  const teamId = await getTeamId(ctx);
  const domain = input.domain.trim().toLowerCase();
  const record = await prisma.organizationDomain.findFirst({
    where: { teamId, domain, status: { not: "REMOVED" } },
    select: { id: true, status: true },
  });
  if (!record) throw new TRPCError({ code: "NOT_FOUND", message: "Domain registration was not found." });
  if (record.status === "ACTIVE" || record.status === "VERIFIED") {
    try {
      const removed = await detachVercelDomain(domain);
      if (!removed) throw new Error("Hosting provider did not confirm domain removal");
    } catch {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The hosting provider could not remove this domain. It remains registered." });
    }
  }
  await prisma.organizationDomain.update({
    where: { id: record.id },
    data: { status: "REMOVED", isPrimary: false, lastError: null },
  });
  await auditDomainChange(teamId, ctx.user.id, "DOMAIN_REMOVED", domain);
  return { success: true, domain };
};
