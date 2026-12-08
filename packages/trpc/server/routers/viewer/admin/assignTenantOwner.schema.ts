import { z } from "zod";

export const ZAssignTenantOwnerSchema = z.object({
  teamId: z.number().int().positive(),
  email: z.string().trim().email().max(254),
});
