import { z } from "zod";

export const ZSetTenantApprovalSchema = z.object({
  teamId: z.number().int().positive(),
  approved: z.boolean(),
  reason: z.string().trim().min(3).max(500),
});
export type TSetTenantApprovalSchema = z.infer<typeof ZSetTenantApprovalSchema>;
