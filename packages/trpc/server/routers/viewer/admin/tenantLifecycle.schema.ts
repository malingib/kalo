import { z } from "zod";

export const ZTransitionTenantLifecycleSchema = z.object({
  teamId: z.number().int().positive(),
  action: z.enum(["SUSPEND", "RESTORE", "ARCHIVE"]),
  reason: z.string().trim().max(1000).optional(),
}).superRefine((value, ctx) => {
  if ((value.action === "SUSPEND" || value.action === "ARCHIVE") && !value.reason) {
    ctx.addIssue({ code: "custom", path: ["reason"], message: "A reason is required for suspension or archival." });
  }
});

export const ZGetTenantLifecycleAuditSchema = z.object({
  teamId: z.number().int().positive(),
  limit: z.number().int().min(1).max(100).default(50),
});

export type TTransitionTenantLifecycleSchema = z.infer<typeof ZTransitionTenantLifecycleSchema>;
