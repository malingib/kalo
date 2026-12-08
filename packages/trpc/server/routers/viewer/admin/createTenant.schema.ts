import { z } from "zod";

export const ZCreateTenantSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
  ownerEmail: z.string().trim().email().max(254),
});

export type TCreateTenantSchema = z.infer<typeof ZCreateTenantSchema>;
