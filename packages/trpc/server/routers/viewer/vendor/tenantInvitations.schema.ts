import { z } from "zod";

export const ZInviteTenantStaffSchema = z.object({
  email: z.string().trim().email().max(254),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
});
export const ZAcceptTenantInviteSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) });
