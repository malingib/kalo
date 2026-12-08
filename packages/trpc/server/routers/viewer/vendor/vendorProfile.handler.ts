import { TRPCError } from "@trpc/server";

import prisma from "@kalo/prisma";
import { Prisma } from "@kalo/prisma/client";
import { decryptMpesaSecret, encryptMpesaSecret } from "@kalo/features/mpesa";
import { getVendorPlan } from "@kalo/features/vendor/planEntitlements";

import type { TRPCAuthedContext } from "../../../procedures/authedProcedure";
import type { TApproveVendorSchema, TUpsertVendorProfileSchema } from "./vendorProfile.schema";

type Ctx = { ctx: TRPCAuthedContext };
type UpsertOpts = { ctx: TRPCAuthedContext; input: TUpsertVendorProfileSchema };
type ApproveOpts = { ctx: TRPCAuthedContext; input: TApproveVendorSchema };
type UpdateMpesaCredentialsOpts = { ctx: TRPCAuthedContext; input: import("./vendorProfile.schema").TUpdateMpesaCredentialsSchema };

const VENDOR_PROFILE_SELECT = {
  id: true,
  userId: true,
  teamId: true,
  businessName: true,
  businessSlug: true,
  businessBio: true,
  logoUrl: true,
  coverImageUrl: true,
  locationText: true,
  locationLat: true,
  locationLng: true,
  currency: true,
  timezone: true,
  planSlug: true,
  isApproved: true,
  isActive: true,
  // M-Pesa (never expose Daraja secrets in list queries)
  mpesaTillNumber: true,
  mpesaPaybill: true,
  mpesaAccountName: true,
  mpesaPayoutPhone: true,
  mpesaShortcode: true,
  mpesaShortcodeType: true,
  smtpHost: true,
  smtpPort: true,
  smtpUsername: true,
  smtpFromEmail: true,
  smtpFromName: true,
  smtpSecure: true,
  // WhatsApp config
  whatsappEnabled: true,
  whatsappGreeting: true,
  whatsappFaqJson: true,
  whatsappOfflineMessage: true,
  whatsappAutoConfirm: true,
  operatingHoursJson: true,
  createdAt: true,
  updatedAt: true,
} as const;

/**
 * Resolve the organisation currently selected on the authenticated user.
 * A team profile is visible only to an accepted member of an active organisation.
 * Users without an active organisation retain the legacy personal profile path.
 */
export const getActiveTenantTeamId = async (ctx: TRPCAuthedContext) => {
  const organizationId = ctx.user.organizationId;
  if (!organizationId) return null;

  const organization = await prisma.team.findUnique({
    where: { id: organizationId },
    select: { id: true, isOrganization: true, tenantLifecycleStatus: true },
  });

  // A non-organisation scope continues to use the original personal profile.
  if (!organization?.isOrganization) return null;

  if (organization.tenantLifecycleStatus !== "ACTIVE") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "This organisation is suspended or archived. Contact the platform administrator.",
    });
  }

  const membership = await prisma.membership.findFirst({
    where: {
      userId: ctx.user.id,
      teamId: organizationId,
      accepted: true,
    },
    select: { teamId: true },
  });

  if (!membership) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You do not have an accepted membership in this organisation.",
    });
  }

  return membership.teamId;
};

/** Only organisation owners/admins may change tenant-wide business or payment settings. */
export const assertTenantProfileAdmin = (ctx: TRPCAuthedContext, teamId: number | null) => {
  if (teamId && !ctx.user.organization?.isOrgAdmin) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Only an organisation owner or administrator can change business, payment, or email settings.",
    });
  }
};

export const getVendorProfileHandler = async ({ ctx }: Ctx) => {
  const teamId = await getActiveTenantTeamId(ctx);
  const select = { ...VENDOR_PROFILE_SELECT, smtpPassword: true } as const;
  const profile = teamId
    ? await prisma.vendorProfile.findUnique({ where: { teamId }, select })
    : await prisma.vendorProfile.findUnique({ where: { userId: ctx.user.id }, select });

  if (!profile) return null;
  const { smtpPassword, ...safeProfile } = profile;
  return { ...safeProfile, hasSmtpPassword: Boolean(smtpPassword) };
};

export const testTenantSmtpHandler = async ({ ctx }: Ctx) => {
  const teamId = await getActiveTenantTeamId(ctx);
  assertTenantProfileAdmin(ctx, teamId);
  if (!ctx.user.email) {
    throw new TRPCError({ code: "BAD_REQUEST", message: "Your account needs an email address to receive the test." });
  }

  const profile = teamId
    ? await prisma.vendorProfile.findUnique({ where: { teamId }, select: {
        id: true, smtpHost: true, smtpPort: true, smtpUsername: true, smtpPassword: true,
        smtpFromEmail: true, smtpFromName: true, smtpSecure: true,
      } })
    : await prisma.vendorProfile.findUnique({ where: { userId: ctx.user.id }, select: {
        id: true, smtpHost: true, smtpPort: true, smtpUsername: true, smtpPassword: true,
        smtpFromEmail: true, smtpFromName: true, smtpSecure: true,
      } });

  if (!profile?.smtpHost || !profile.smtpFromEmail) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Complete the business SMTP host and sender email first." });
  }
  if (profile.smtpUsername && !profile.smtpPassword) {
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Save the SMTP password for this authenticated SMTP account before testing delivery." });
  }

  try {
    let password: string | undefined;
    if (profile.smtpPassword) {
      const storedPassword = decryptMpesaSecret(profile.smtpPassword);
      password = storedPassword.plaintext;
      if (!storedPassword.encrypted) {
        await prisma.vendorProfile.update({
          where: { id: profile.id },
          data: { smtpPassword: encryptMpesaSecret(storedPassword.plaintext) },
        });
      }
    }
    const nodemailer = await import("nodemailer");
    const transport = nodemailer.createTransport({
      host: profile.smtpHost,
      port: profile.smtpPort ?? 587,
      secure: profile.smtpSecure,
      ...(profile.smtpUsername ? { auth: { user: profile.smtpUsername, pass: password ?? "" } } : {}),
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    await transport.verify();
    await transport.sendMail({
      from: { name: profile.smtpFromName ?? "Business notifications", address: profile.smtpFromEmail },
      to: ctx.user.email,
      subject: "Business SMTP test",
      text: "This test confirms that your business SMTP configuration can deliver email.",
    });
    return { success: true, recipient: ctx.user.email };
  } catch (_error) {
    console.error("Tenant SMTP test failed.", { teamId, userId: ctx.user.id });
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "SMTP verification or test delivery failed. Check the host, port, TLS and credentials." });
  }
};

export const upsertVendorProfileHandler = async ({ ctx, input }: UpsertOpts) => {
  const teamId = await getActiveTenantTeamId(ctx);
  assertTenantProfileAdmin(ctx, teamId);

  if (input.whatsappEnabled === true) {
    const current = teamId
      ? await prisma.vendorProfile.findUnique({ where: { teamId }, select: { planSlug: true } })
      : await prisma.vendorProfile.findUnique({ where: { userId: ctx.user.id }, select: { planSlug: true } });
    if (!getVendorPlan(current?.planSlug ?? "starter").whatsappAutomation) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "WhatsApp automation is available on Professional and Business plans.",
      });
    }
  }

  const data = {
    ...(input.businessName !== undefined && { businessName: input.businessName }),
    ...(input.businessSlug !== undefined && { businessSlug: input.businessSlug }),
    ...(input.businessBio !== undefined && { businessBio: input.businessBio }),
    ...(input.logoUrl !== undefined && { logoUrl: input.logoUrl }),
    ...(input.coverImageUrl !== undefined && { coverImageUrl: input.coverImageUrl }),
    ...(input.locationText !== undefined && { locationText: input.locationText }),
    ...(input.locationLat !== undefined && { locationLat: input.locationLat }),
    ...(input.locationLng !== undefined && { locationLng: input.locationLng }),
    ...(input.currency !== undefined && { currency: input.currency }),
    ...(input.timezone !== undefined && { timezone: input.timezone }),
    ...(input.mpesaTillNumber !== undefined && { mpesaTillNumber: input.mpesaTillNumber }),
    ...(input.mpesaPaybill !== undefined && { mpesaPaybill: input.mpesaPaybill }),
    ...(input.mpesaAccountName !== undefined && { mpesaAccountName: input.mpesaAccountName }),
    ...(input.mpesaPayoutPhone !== undefined && { mpesaPayoutPhone: input.mpesaPayoutPhone }),
    ...(input.mpesaShortcode !== undefined && { mpesaShortcode: input.mpesaShortcode }),
    ...(input.mpesaShortcodeType !== undefined && { mpesaShortcodeType: input.mpesaShortcodeType }),
    ...(input.mpesaPasskey !== undefined && { mpesaPasskey: encryptMpesaSecret(input.mpesaPasskey) }),
    ...(input.smtpHost !== undefined && { smtpHost: input.smtpHost }),
    ...(input.smtpPort !== undefined && { smtpPort: input.smtpPort }),
    ...(input.smtpUsername !== undefined && { smtpUsername: input.smtpUsername }),
    ...(input.smtpPassword !== undefined && { smtpPassword: encryptMpesaSecret(input.smtpPassword) }),
    ...(input.smtpFromEmail !== undefined && { smtpFromEmail: input.smtpFromEmail }),
    ...(input.smtpFromName !== undefined && { smtpFromName: input.smtpFromName }),
    ...(input.smtpSecure !== undefined && { smtpSecure: input.smtpSecure }),
    ...(input.whatsappEnabled !== undefined && { whatsappEnabled: input.whatsappEnabled }),
    ...(input.whatsappGreeting !== undefined && { whatsappGreeting: input.whatsappGreeting }),
    ...(input.whatsappFaqJson !== undefined && {
      whatsappFaqJson: input.whatsappFaqJson === null ? Prisma.DbNull : input.whatsappFaqJson,
    }),
    ...(input.whatsappOfflineMessage !== undefined && { whatsappOfflineMessage: input.whatsappOfflineMessage }),
    ...(input.whatsappAutoConfirm !== undefined && { whatsappAutoConfirm: input.whatsappAutoConfirm }),
    ...(input.operatingHoursJson !== undefined && {
      operatingHoursJson: input.operatingHoursJson === null ? Prisma.DbNull : input.operatingHoursJson,
    }),
  };

  return prisma.$transaction(async (tx) => {
    // Prefer the organisation-owned record. If this is the first organisation
    // save, promote the user's existing legacy profile instead of duplicating it.
    const existing = teamId
      ? await tx.vendorProfile.findUnique({ where: { teamId } })
      : await tx.vendorProfile.findUnique({ where: { userId: ctx.user.id } });

    let profile;
    if (existing) {
      profile = await tx.vendorProfile.update({
        where: { id: existing.id },
        data: { ...data, ...(teamId && !existing.teamId ? { teamId } : {}) },
        select: VENDOR_PROFILE_SELECT,
      });
    } else {
      const legacyProfile = teamId
        ? await tx.vendorProfile.findUnique({ where: { userId: ctx.user.id } })
        : null;

      if (legacyProfile?.teamId && legacyProfile.teamId !== teamId) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "This user profile is already associated with another organisation.",
        });
      }

      profile = legacyProfile
        ? await tx.vendorProfile.update({
            where: { id: legacyProfile.id },
            data: { ...data, teamId },
            select: VENDOR_PROFILE_SELECT,
          })
        : await tx.vendorProfile.create({
            data: { userId: ctx.user.id, ...(teamId ? { teamId } : {}), ...data },
            select: VENDOR_PROFILE_SELECT,
          });
    }

    // Legacy user-level M-Pesa routing remains in place only for personal
    // profiles. Organisation payment routing is migrated separately so one
    // member's user credentials are never overwritten with shared tenant data.
    if (!teamId && (input.mpesaTillNumber !== undefined || input.mpesaPaybill !== undefined)) {
      await tx.user.update({
        where: { id: ctx.user.id },
        data: {
          ...(input.mpesaTillNumber !== undefined && { mpesaTillNumber: input.mpesaTillNumber }),
          ...(input.mpesaPaybill !== undefined && { mpesaPaybill: input.mpesaPaybill }),
        },
      });
    }

    // Record tenant-wide configuration changes without ever writing credential values.
    if (teamId && Object.keys(data).length > 0) {
      const changedFields = Object.keys(data).sort().join(", ");
      await tx.tenantLifecycleAudit.create({
        data: {
          teamId,
          fromStatus: "ACTIVE",
          toStatus: "ACTIVE",
          action: "TENANT_SETTINGS_UPDATED",
          reason: `Updated tenant configuration fields: ${changedFields}`,
          actorUserId: ctx.user.id,
        },
      });
    }

    return profile;
  });
};

/** Super admin only — approve or suspend a vendor */
export const approveVendorHandler = async ({ ctx, input }: ApproveOpts) => {
  if (ctx.user.role !== "ADMIN") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Only platform admins can approve vendors" });
  }

  const profile = await prisma.vendorProfile.findUnique({
    where: { userId: input.vendorUserId },
    select: { id: true },
  });

  if (!profile) {
    throw new TRPCError({ code: "NOT_FOUND", message: `Vendor profile for user ${input.vendorUserId} not found` });
  }

  return prisma.vendorProfile.update({
    where: { userId: input.vendorUserId },
    data: { isApproved: input.isApproved },
    select: { userId: true, businessName: true, isApproved: true },
  });
};

/** Super admin only — list all vendor profiles (paginated) */
export const listVendorsHandler = async ({ ctx }: Ctx) => {
  if (ctx.user.role !== "ADMIN") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Only platform admins can list all vendors" });
  }

  return prisma.vendorProfile.findMany({
    select: {
      id: true,
      userId: true,
      businessName: true,
      businessSlug: true,
      planSlug: true,
      isApproved: true,
      isActive: true,
      createdAt: true,
      user: { select: { email: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
};


/** Return configuration state only; never expose a stored shortcode secret or passkey. */
export const getMpesaCredentialsStatusHandler = async ({ ctx }: Ctx) => {
  const teamId = await getActiveTenantTeamId(ctx);
  const profile = teamId
    ? await prisma.vendorProfile.findUnique({ where: { teamId }, select: { mpesaShortcode: true, mpesaShortcodeType: true, mpesaTillNumber: true, mpesaPasskey: true } })
    : await prisma.vendorProfile.findUnique({ where: { userId: ctx.user.id }, select: { mpesaShortcode: true, mpesaShortcodeType: true, mpesaTillNumber: true, mpesaPasskey: true } });
  return {
    shortcode: profile?.mpesaShortcode ?? "",
    shortcodeType: profile?.mpesaShortcodeType === "BUY_GOODS" ? ("BUY_GOODS" as const) : ("PAYBILL" as const),
    tillNumber: profile?.mpesaTillNumber ?? "",
    hasShortcode: Boolean(profile?.mpesaShortcode),
    hasPasskey: Boolean(profile?.mpesaPasskey),
  };
};

/** Store tenant Daraja receiver details; secrets are encrypted and never returned. */
export const updateMpesaCredentialsHandler = async ({ ctx, input }: UpdateMpesaCredentialsOpts) => {
  const teamId = await getActiveTenantTeamId(ctx);
  assertTenantProfileAdmin(ctx, teamId);
  const profile = teamId
    ? await prisma.vendorProfile.findUnique({ where: { teamId }, select: { id: true, mpesaPasskey: true, mpesaTillNumber: true } })
    : await prisma.vendorProfile.findUnique({ where: { userId: ctx.user.id }, select: { id: true, mpesaPasskey: true, mpesaTillNumber: true } });
  if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Vendor profile not found" });
  if (!input.passkey && !profile.mpesaPasskey) throw new TRPCError({ code: "BAD_REQUEST", message: "Enter your Daraja passkey to complete M-Pesa setup" });
  if (input.shortcodeType === "BUY_GOODS" && !input.tillNumber && !profile.mpesaTillNumber) throw new TRPCError({ code: "BAD_REQUEST", message: "Enter the Buy Goods Till number used as the STK receiver" });
  await prisma.$transaction(async (tx) => {
    await tx.vendorProfile.update({
      where: { id: profile.id },
      data: {
        mpesaShortcode: input.shortcode,
        mpesaShortcodeType: input.shortcodeType,
        ...(input.tillNumber ? { mpesaTillNumber: input.tillNumber } : {}),
        ...(input.passkey ? { mpesaPasskey: encryptMpesaSecret(input.passkey) } : {}),
      },
    });
    if (teamId) {
      await tx.tenantLifecycleAudit.create({
        data: {
          teamId,
          fromStatus: "ACTIVE",
          toStatus: "ACTIVE",
          action: "TENANT_PAYMENT_SETTINGS_UPDATED",
          reason: "Updated tenant Daraja receiving configuration; credential values are not recorded.",
          actorUserId: ctx.user.id,
        },
      });
    }
  });
  return { saved: true, hasShortcode: true, hasPasskey: true };
};

/** Platform admin only — suspend or reactivate a vendor without deleting its data. */
export const updateVendorStatusHandler = async ({ ctx, input }: {
  ctx: TRPCAuthedContext;
  input: import("./vendorProfile.schema").TUpdateVendorStatusSchema;
}) => {
  if (ctx.user.role !== "ADMIN") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Only platform admins can change vendor status" });
  }

  const profile = await prisma.vendorProfile.findUnique({
    where: { userId: input.vendorUserId },
    select: { userId: true },
  });
  if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Vendor profile not found" });

  return prisma.vendorProfile.update({
    where: { userId: input.vendorUserId },
    data: { isActive: input.isActive, suspensionReason: input.isActive ? null : "ADMIN" },
    select: { userId: true, businessName: true, isApproved: true, isActive: true },
  });
};
