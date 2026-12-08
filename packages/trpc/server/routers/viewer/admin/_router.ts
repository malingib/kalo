import { authedAdminProcedure } from "../../../procedures/authedProcedure";
import { router } from "../../../trpc";
import { ZAdminAssignFeatureToTeamSchema } from "./assignFeatureToTeam.schema";
import { ZCreateCouponSchema } from "./createCoupon.schema";
import { ZCreateSelfHostedLicenseSchema } from "./createSelfHostedLicenseKey.schema";
import { ZAdminGetTeamsForFeatureSchema } from "./getTeamsForFeature.schema";
import { ZListMembersSchema } from "./listPaginated.schema";
import { ZAdminLockUserAccountSchema } from "./lockUserAccount.schema";
import { ZAdminRemoveTwoFactor } from "./removeTwoFactor.schema";
import { ZAdminPasswordResetSchema } from "./sendPasswordReset.schema";
import { ZSetSMSLockState } from "./setSMSLockState.schema";
import { toggleFeatureFlag } from "./toggleFeatureFlag.procedure";
import { ZAdminUnassignFeatureFromTeamSchema } from "./unassignFeatureFromTeam.schema";
import { watchlistRouter } from "./watchlist/_router";
import { ZGetPlatformSettingsSchema, ZUpdatePlatformSettingsSchema } from "./platformSettings.schema";
import { ZGetTenantLifecycleAuditSchema, ZTransitionTenantLifecycleSchema } from "./tenantLifecycle.schema";
import { ZListTenantLifecycleSchema } from "./listTenantLifecycle.schema";
import { ZAssignTenantOwnerSchema } from "./assignTenantOwner.schema";
import { ZCreateTenantSchema } from "./createTenant.schema";
import { ZSetTenantApprovalSchema } from "./tenantApproval.schema";
import { ZRetryTenantDomainCleanupSchema } from "./retryTenantDomainCleanup.schema";

const NAMESPACE = "admin";

const namespaced = (s: string) => `${NAMESPACE}.${s}`;

export const adminRouter = router({
  listPaginated: authedAdminProcedure.input(ZListMembersSchema).query(async (opts) => {
    const { default: handler } = await import("./listPaginated.handler");
    return handler(opts);
  }),
  sendPasswordReset: authedAdminProcedure.input(ZAdminPasswordResetSchema).mutation(async (opts) => {
    const { default: handler } = await import("./sendPasswordReset.handler");
    return handler(opts);
  }),
  lockUserAccount: authedAdminProcedure.input(ZAdminLockUserAccountSchema).mutation(async (opts) => {
    const { default: handler } = await import("./lockUserAccount.handler");
    return handler(opts);
  }),
  toggleFeatureFlag,
  removeTwoFactor: authedAdminProcedure.input(ZAdminRemoveTwoFactor).mutation(async (opts) => {
    const { default: handler } = await import("./removeTwoFactor.handler");
    return handler(opts);
  }),
  getSMSLockStateTeamsUsers: authedAdminProcedure.query(async (opts) => {
    const { default: handler } = await import("./getSMSLockStateTeamsUsers.handler");
    return handler(opts);
  }),
  setSMSLockState: authedAdminProcedure.input(ZSetSMSLockState).mutation(async (opts) => {
    const { default: handler } = await import("./setSMSLockState.handler");
    return handler(opts);
  }),
  createSelfHostedLicense: authedAdminProcedure
    .input(ZCreateSelfHostedLicenseSchema)
    .mutation(async (opts) => {
      const { default: handler } = await import("./createSelfHostedLicenseKey.handler");
      return handler(opts);
    }),
  createCoupon: authedAdminProcedure.input(ZCreateCouponSchema).mutation(async (opts) => {
    const { default: handler } = await import("./createCoupon.handler");
    return handler(opts);
  }),
  getTeamsForFeature: authedAdminProcedure.input(ZAdminGetTeamsForFeatureSchema).query(async (opts) => {
    const { default: handler } = await import("./getTeamsForFeature.handler");
    return handler(opts);
  }),
  assignFeatureToTeam: authedAdminProcedure.input(ZAdminAssignFeatureToTeamSchema).mutation(async (opts) => {
    const { default: handler } = await import("./assignFeatureToTeam.handler");
    return handler(opts);
  }),
  unassignFeatureFromTeam: authedAdminProcedure
    .input(ZAdminUnassignFeatureFromTeamSchema)
    .mutation(async (opts) => {
      const { default: handler } = await import("./unassignFeatureFromTeam.handler");
      return handler(opts);
    }),
  watchlist: watchlistRouter,
  getPlatformSettings: authedAdminProcedure.input(ZGetPlatformSettingsSchema).query(async (opts) => {
    const { getPlatformSettingsHandler } = await import("./platformSettings.handler");
    return getPlatformSettingsHandler(opts);
  }),
  updatePlatformSettings: authedAdminProcedure.input(ZUpdatePlatformSettingsSchema).mutation(async (opts) => {
    const { updatePlatformSettingsHandler } = await import("./platformSettings.handler");
    return updatePlatformSettingsHandler(opts);
  }),
  testPlatformSmtp: authedAdminProcedure.mutation(async (opts) => {
    const { testPlatformSmtpHandler } = await import("./testPlatformSmtp.handler");
    return testPlatformSmtpHandler(opts);
  }),
  createTenant: authedAdminProcedure.input(ZCreateTenantSchema).mutation(async (opts) => {
    const { default: handler } = await import("./createTenant.handler");
    return handler(opts);
  }),
  listTenantLifecycle: authedAdminProcedure.input(ZListTenantLifecycleSchema).query(async (opts) => {
    const { default: handler } = await import("./listTenantLifecycle.handler");
    return handler(opts);
  }),
  transitionTenantLifecycle: authedAdminProcedure.input(ZTransitionTenantLifecycleSchema).mutation(async (opts) => {
    const { default: handler } = await import("./transitionTenantLifecycle.handler");
    return handler(opts);
  }),
  assignTenantOwner: authedAdminProcedure.input(ZAssignTenantOwnerSchema).mutation(async (opts) => {
    const { default: handler } = await import("./assignTenantOwner.handler");
    return handler(opts);
  }),
  setTenantApproval: authedAdminProcedure.input(ZSetTenantApprovalSchema).mutation(async (opts) => {
    const { default: handler } = await import("./setTenantApproval.handler");
    return handler(opts);
  }),
  retryTenantDomainCleanup: authedAdminProcedure.input(ZRetryTenantDomainCleanupSchema).mutation(async (opts) => {
    const { default: handler } = await import("./retryTenantDomainCleanup.handler");
    return handler(opts);
  }),
  getTenantSupportSnapshot: authedAdminProcedure.input(ZGetTenantLifecycleAuditSchema.pick({ teamId: true })).query(async (opts) => {
    const { default: handler } = await import("./getTenantSupportSnapshot.handler");
    return handler(opts);
  }),
  getTenantLifecycleAudit: authedAdminProcedure.input(ZGetTenantLifecycleAuditSchema).query(async (opts) => {
    const { default: handler } = await import("./getTenantLifecycleAudit.handler");
    return handler(opts);
  }),
});
