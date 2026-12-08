import { z } from "zod";

export const ZGetPlatformSettingsSchema = z.object({});

export const ZUpdatePlatformSettingsSchema = z.object({
  platformFeePercent: z.number().min(0).max(100).optional(),
  platformFeeCurrency: z.string().max(3).optional(),
  subscriptionPlans: z
    .array(
      z.object({
        slug: z.string(),
        label: z.string(),
        maxServices: z.number().int(),
        feePercent: z.number().min(0).max(100),
      })
    )
    .optional(),
  platformMpesaShortcode: z.string().trim().regex(/^[0-9]{5,10}$/).optional().nullable(),
  platformMpesaShortcodeType: z.enum(["PAYBILL", "BUY_GOODS"]).optional(),
  platformMpesaTillNumber: z.string().trim().regex(/^[0-9]{5,10}$/).optional().nullable(),
  platformMpesaPasskey: z.string().trim().min(1).max(256).optional(),
  platformSmtpHost: z.string().trim().min(1).max(255).optional().nullable(),
  platformSmtpPort: z.number().int().min(1).max(65535).optional().nullable(),
  platformSmtpUsername: z.string().max(255).optional().nullable(),
  platformSmtpPassword: z.string().min(1).max(512).optional(),
  platformSmtpFromEmail: z.string().email().optional().nullable(),
  platformSmtpFromName: z.string().max(120).optional().nullable(),
  platformSmtpSecure: z.boolean().optional(),
  // Central WhatsApp Gateway
  centralWhatsappPhone: z.string().optional().nullable(),
  centralWhatsappEnabled: z.boolean().optional(),
  // Vendor onboarding
  requireVendorApproval: z.boolean().optional(),
});

export type TUpdatePlatformSettingsSchema = z.infer<typeof ZUpdatePlatformSettingsSchema>;
