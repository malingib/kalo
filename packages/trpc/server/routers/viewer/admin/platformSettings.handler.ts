import prisma from "@kalo/prisma";
import { encryptMpesaSecret } from "@kalo/features/mpesa";

import type { TRPCAuthedContext } from "../../../procedures/authedProcedure";
import type { TUpdatePlatformSettingsSchema } from "./platformSettings.schema";

type GetOptions = { ctx: TRPCAuthedContext };
type UpdateOptions = { ctx: TRPCAuthedContext; input: TUpdatePlatformSettingsSchema };

export const getPlatformSettingsHandler = async ({ ctx: _ctx }: GetOptions) => {
  // There is exactly one row; create it with defaults if not yet seeded.
  const existing = await prisma.platformSettings.findFirst({
    select: {
      id: true,
      platformFeePercent: true,
      platformFeeCurrency: true,
      subscriptionPlans: true,
      centralWhatsappPhone: true,
      centralWhatsappEnabled: true,
      requireVendorApproval: true,
      platformMpesaShortcode: true,
      platformMpesaShortcodeType: true,
      platformMpesaTillNumber: true,
      platformMpesaPasskey: true,
      platformSmtpPassword: true,
      platformSmtpHost: true,
      platformSmtpPort: true,
      platformSmtpUsername: true,
      platformSmtpFromEmail: true,
      platformSmtpFromName: true,
      platformSmtpSecure: true,
      updatedAt: true,
    },
  });

  if (existing) return { ...existing, hasPlatformMpesaPasskey: Boolean(existing.platformMpesaPasskey), platformMpesaPasskey: undefined, hasPlatformSmtpPassword: Boolean(existing.platformSmtpPassword), platformSmtpPassword: undefined };

  // Seed defaults on first access without returning stored secrets.
  const created = await prisma.platformSettings.create({
    data: {},
    select: {
      id: true,
      platformFeePercent: true,
      platformFeeCurrency: true,
      subscriptionPlans: true,
      centralWhatsappPhone: true,
      centralWhatsappEnabled: true,
      requireVendorApproval: true,
      platformMpesaShortcode: true,
      platformMpesaShortcodeType: true,
      platformMpesaTillNumber: true,
      platformMpesaPasskey: true,
      platformSmtpHost: true,
      platformSmtpPort: true,
      platformSmtpUsername: true,
      platformSmtpPassword: true,
      platformSmtpFromEmail: true,
      platformSmtpFromName: true,
      platformSmtpSecure: true,
      updatedAt: true,
    },
  });
  return { ...created, hasPlatformMpesaPasskey: Boolean(created.platformMpesaPasskey), platformMpesaPasskey: undefined, hasPlatformSmtpPassword: Boolean(created.platformSmtpPassword), platformSmtpPassword: undefined };
};

export const updatePlatformSettingsHandler = async ({ ctx: _ctx, input }: UpdateOptions) => {
  const existing = await prisma.platformSettings.findFirst({ select: { id: true } });

  const data = {
    ...(input.platformFeePercent !== undefined && { platformFeePercent: input.platformFeePercent }),
    ...(input.platformFeeCurrency !== undefined && { platformFeeCurrency: input.platformFeeCurrency }),
    ...(input.subscriptionPlans !== undefined && { subscriptionPlans: input.subscriptionPlans }),
    ...(input.centralWhatsappPhone !== undefined && { centralWhatsappPhone: input.centralWhatsappPhone }),
    ...(input.centralWhatsappEnabled !== undefined && { centralWhatsappEnabled: input.centralWhatsappEnabled }),
    ...(input.requireVendorApproval !== undefined && { requireVendorApproval: input.requireVendorApproval }),
    ...(input.platformMpesaShortcode !== undefined && { platformMpesaShortcode: input.platformMpesaShortcode }),
    ...(input.platformMpesaShortcodeType !== undefined && { platformMpesaShortcodeType: input.platformMpesaShortcodeType }),
    ...(input.platformMpesaTillNumber !== undefined && { platformMpesaTillNumber: input.platformMpesaTillNumber }),
    ...(input.platformMpesaPasskey !== undefined && { platformMpesaPasskey: encryptMpesaSecret(input.platformMpesaPasskey) }),
    ...(input.platformSmtpHost !== undefined && { platformSmtpHost: input.platformSmtpHost }),
    ...(input.platformSmtpPort !== undefined && { platformSmtpPort: input.platformSmtpPort }),
    ...(input.platformSmtpUsername !== undefined && { platformSmtpUsername: input.platformSmtpUsername }),
    ...(input.platformSmtpPassword !== undefined && { platformSmtpPassword: encryptMpesaSecret(input.platformSmtpPassword) }),
    ...(input.platformSmtpFromEmail !== undefined && { platformSmtpFromEmail: input.platformSmtpFromEmail }),
    ...(input.platformSmtpFromName !== undefined && { platformSmtpFromName: input.platformSmtpFromName }),
    ...(input.platformSmtpSecure !== undefined && { platformSmtpSecure: input.platformSmtpSecure }),
  };

  if (existing) {
    const updated = await prisma.platformSettings.update({ where: { id: existing.id }, data });
    return { ...updated, hasPlatformMpesaPasskey: Boolean(updated.platformMpesaPasskey), platformMpesaPasskey: undefined, hasPlatformSmtpPassword: Boolean(updated.platformSmtpPassword), platformSmtpPassword: undefined };
  }
  const created = await prisma.platformSettings.create({ data });
  return { ...created, hasPlatformMpesaPasskey: Boolean(created.platformMpesaPasskey), platformMpesaPasskey: undefined, hasPlatformSmtpPassword: Boolean(created.platformSmtpPassword), platformSmtpPassword: undefined };
};
