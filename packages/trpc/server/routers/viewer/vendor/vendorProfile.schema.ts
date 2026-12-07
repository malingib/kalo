import { z } from "zod";

export const ZGetVendorProfileSchema = z.object({});

export const ZUpsertVendorProfileSchema = z.object({
  // Storefront
  businessName: z.string().min(2).max(100).optional(),
  businessSlug: z
    .string()
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase with hyphens only")
    .min(2)
    .max(50)
    .optional(),
  businessBio: z.string().max(500).optional().nullable(),
  logoUrl: z.string().url().optional().nullable(),
  coverImageUrl: z.string().url().optional().nullable(),
  locationText: z.string().max(200).optional().nullable(),
  locationLat: z.number().optional().nullable(),
  locationLng: z.number().optional().nullable(),
  currency: z.string().max(3).optional(),
  timezone: z.string().optional(),

  // Tenant M-Pesa (own payments)
  mpesaTillNumber: z.string().max(10).optional().nullable(),
  mpesaPaybill: z.string().max(10).optional().nullable(),
  mpesaAccountName: z.string().max(50).optional().nullable(),
  mpesaPayoutPhone: z.string().max(15).optional().nullable(),
  mpesaShortcode: z.string().trim().regex(/^[0-9]{5,10}$/).optional(),
  mpesaShortcodeType: z.enum(["PAYBILL", "BUY_GOODS"]).optional(),
  mpesaPasskey: z.string().trim().min(1).max(256).optional(),
  smtpHost: z.string().trim().min(1).max(255).optional().nullable(),
  smtpPort: z.number().int().min(1).max(65535).optional().nullable(),
  smtpUsername: z.string().max(255).optional().nullable(),
  smtpPassword: z.string().min(1).max(512).optional(),
  smtpFromEmail: z.string().email().optional().nullable(),
  smtpFromName: z.string().max(120).optional().nullable(),
  smtpSecure: z.boolean().optional(),

  // WhatsApp Automation
  whatsappEnabled: z.boolean().optional(),
  whatsappGreeting: z.string().max(500).optional().nullable(),
  whatsappFaqJson: z
    .array(
      z.object({
        question: z.string().max(200),
        answer: z.string().max(500),
      })
    )
    .optional()
    .nullable(),
  whatsappOfflineMessage: z.string().max(300).optional().nullable(),
  whatsappAutoConfirm: z.boolean().optional(),

  // Operating Hours
  operatingHoursJson: z
    .array(
      z.object({
        day: z.number().int().min(0).max(6),   // 0=Sun … 6=Sat
        open: z.string().regex(/^\d{2}:\d{2}$/),
        close: z.string().regex(/^\d{2}:\d{2}$/),
        closed: z.boolean().optional(),
      })
    )
    .optional()
    .nullable(),
});

export const ZApproveVendorSchema = z.object({
  vendorUserId: z.number().int(),
  isApproved: z.boolean(),
});

export type TUpsertVendorProfileSchema = z.infer<typeof ZUpsertVendorProfileSchema>;
export type TApproveVendorSchema = z.infer<typeof ZApproveVendorSchema>;


export const ZUpdateMpesaCredentialsSchema = z.object({
  shortcode: z.string().trim().regex(/^\d{5,10}$/, "Enter a valid M-Pesa business shortcode"),
  shortcodeType: z.enum(["PAYBILL", "BUY_GOODS"]).default("PAYBILL"),
  tillNumber: z.string().trim().regex(/^\d{5,10}$/, "Enter a valid Buy Goods Till number").optional(),
  passkey: z.string().trim().min(1).max(256).optional(),
});

export type TUpdateMpesaCredentialsSchema = z.infer<typeof ZUpdateMpesaCredentialsSchema>;

export const ZUpdateVendorStatusSchema = z.object({
  vendorUserId: z.number().int().positive(),
  isActive: z.boolean(),
});

export type TUpdateVendorStatusSchema = z.infer<typeof ZUpdateVendorStatusSchema>;
