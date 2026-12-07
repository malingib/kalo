import { z } from "zod";

export const ZListTenantLifecycleSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED", "ARCHIVED", "ALL"]).default("ALL"),
  search: z.string().trim().max(120).optional(),
});

export type TListTenantLifecycleSchema = z.infer<typeof ZListTenantLifecycleSchema>;
