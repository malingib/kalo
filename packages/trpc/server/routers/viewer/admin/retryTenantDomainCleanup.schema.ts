import { z } from "zod";

export const ZRetryTenantDomainCleanupSchema = z.object({ teamId: z.number().int().positive() });
export type TRetryTenantDomainCleanupSchema = z.infer<typeof ZRetryTenantDomainCleanupSchema>;
