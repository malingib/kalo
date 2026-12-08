import { TRPCError } from "@trpc/server";
import { prisma } from "@kalo/prisma";
import type { TrpcSessionUser } from "../../../types";

type Options = { ctx: { user: NonNullable<TrpcSessionUser> }; input: { teamId: number } };

const getTenantSupportSnapshotHandler = async ({ input }: Options) => {
  const tenant = await prisma.team.findFirst({
    where: { id: input.teamId, isOrganization: true },
    select: {
      id: true, name: true, slug: true, tenantLifecycleStatus: true,
      tenantSuspendedAt: true, tenantSuspensionReason: true, tenantArchivedAt: true,
      createdAt: true,
      members: {
        where: { accepted: true },
        select: { role: true, user: { select: { id: true, name: true, email: true } } },
        orderBy: { role: "asc" },
      },
      vendorProfile: {
        select: {
          userId: true,
          businessName: true,
          isApproved: true,
          isActive: true,
          mpesaShortcode: true,
          mpesaPasskey: true,
          smtpHost: true,
          smtpFromEmail: true,
          smtpPassword: true,
        },
      },
      organizationDomains: {
        where: { status: { not: "REMOVED" } },
        select: { domain: true, status: true, isPrimary: true, lastError: true },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
      },
      mpesaSubscriptions: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { planName: true, amountKes: true, status: true, currentPeriodEnd: true, subscriptionType: true },
      },
      lifecycleEvents: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, action: true, fromStatus: true, toStatus: true, reason: true, actorUserId: true, createdAt: true },
      },
    },
  });
  if (!tenant) throw new TRPCError({ code: "NOT_FOUND", message: "Organisation not found." });
  const profile = tenant.vendorProfile;
  const vendorPlanSubscription = profile?.userId
    ? await prisma.mPesaSubscription.findFirst({
        where: { userId: profile.userId, subscriptionType: "VENDOR" },
        orderBy: { createdAt: "desc" },
        select: { planName: true, amountKes: true, status: true, currentPeriodEnd: true, subscriptionType: true },
      })
    : null;
  const workspaceSubscription = tenant.mpesaSubscriptions[0] ?? null;
  const pendingInvitations = await prisma.verificationToken.findMany({
    where: { teamId: tenant.id, identifier: { startsWith: "kalo-tenant-invite:" }, expires: { gt: new Date() } },
    select: { identifier: true, expires: true },
    orderBy: { expires: "asc" },
  });
  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    status: tenant.tenantLifecycleStatus,
    suspendedAt: tenant.tenantSuspendedAt,
    suspensionReason: tenant.tenantSuspensionReason,
    archivedAt: tenant.tenantArchivedAt,
    createdAt: tenant.createdAt,
    members: tenant.members,
    invitations: pendingInvitations.map((invite) => {
      const [email, role] = invite.identifier.slice("kalo-tenant-invite:".length).split(":");
      return { email, role, expires: invite.expires };
    }),
    domains: tenant.organizationDomains,
    subscription: workspaceSubscription ?? vendorPlanSubscription,
    configuration: {
      hasBookingReceiver: Boolean(profile?.mpesaShortcode && profile.mpesaPasskey),
      hasTenantSmtp: Boolean(profile?.smtpHost && profile.smtpFromEmail && profile.smtpPassword),
      businessName: profile?.businessName ?? null,
      vendorApproved: Boolean(profile?.isApproved),
      vendorActive: Boolean(profile?.isActive),
    },
    audit: tenant.lifecycleEvents,
  };
};

export default getTenantSupportSnapshotHandler;
