import { TRPCError } from "@trpc/server";
import { ProfileRepository } from "@kalo/features/profile/repositories/ProfileRepository";
import { getOrgUsernameFromEmail } from "@kalo/features/auth/signup/utils/getOrgUsernameFromEmail";
import slugify from "@kalo/lib/slugify";
import { prisma } from "@kalo/prisma";
import { MembershipRole } from "@kalo/prisma/enums";
import type { TrpcSessionUser } from "../../../types";
import type { TCreateTenantSchema } from "./createTenant.schema";

type Options = { ctx: { user: NonNullable<TrpcSessionUser> }; input: TCreateTenantSchema };

const createTenantHandler = async ({ ctx, input }: Options) => {
  const email = input.ownerEmail.trim().toLowerCase();
  return prisma.$transaction(async (tx) => {
    const owner = await tx.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" }, emailVerified: { not: null } },
      select: { id: true, email: true, username: true, organizationId: true },
    });
    if (!owner) throw new TRPCError({ code: "NOT_FOUND", message: "Create and verify the tenant owner’s Kalo account before provisioning the workspace." });
    if (owner.organizationId) throw new TRPCError({ code: "CONFLICT", message: "This account is already assigned to an organisation. Transfer or resolve its current organisation first." });

    const baseSlug = slugify(input.slug?.trim() || input.name).slice(0, 50) || "workspace";
    // Serialize tenant slug allocation so concurrent Platform Owner provisioning
    // requests cannot reserve the same root organisation slug.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('kalo:tenant:create'), hashtext(${baseSlug}))`;
    let slug = baseSlug;
    for (let suffix = 2; suffix <= 100; suffix++) {
      const existing = await tx.team.findFirst({ where: { slug, parentId: null }, select: { id: true } });
      if (!existing) break;
      slug = `${baseSlug.slice(0, 45)}-${suffix}`;
    }
    if (await tx.team.findFirst({ where: { slug, parentId: null }, select: { id: true } })) {
      throw new TRPCError({ code: "CONFLICT", message: "Could not reserve a unique organisation slug. Choose another slug." });
    }

    const platformSettings = await tx.platformSettings.findFirst({ select: { requireVendorApproval: true } });
    const approvalRequired = platformSettings?.requireVendorApproval ?? true;

    const team = await tx.team.create({
      data: {
        name: input.name.trim(),
        slug,
        isOrganization: true,
        tenantLifecycleStatus: "ACTIVE",
        organizationSettings: {
          create: {
            orgAutoAcceptEmail: "",
            isOrganizationConfigured: false,
            isOrganizationVerified: false,
            orgAutoJoinOnSignup: false,
          },
        },
      },
      select: { id: true, name: true, slug: true },
    });

    const username = owner.username || getOrgUsernameFromEmail(owner.email, null);
    await tx.membership.create({
      data: { teamId: team.id, userId: owner.id, role: MembershipRole.OWNER, accepted: true },
    });
    await tx.profile.upsert({
      where: { userId_organizationId: { userId: owner.id, organizationId: team.id } },
      create: {
        uid: ProfileRepository.generateProfileUid(),
        userId: owner.id,
        organizationId: team.id,
        username,
      },
      update: { username },
    });

    const existingVendorProfile = await tx.vendorProfile.findUnique({
      where: { userId: owner.id },
      select: { id: true, teamId: true },
    });
    if (existingVendorProfile?.teamId) {
      throw new TRPCError({ code: "CONFLICT", message: "The selected owner already has a business profile assigned to another tenant." });
    }
    if (existingVendorProfile) {
      await tx.vendorProfile.update({ where: { id: existingVendorProfile.id }, data: { teamId: team.id, isApproved: !approvalRequired } });
    } else {
      await tx.vendorProfile.create({ data: { userId: owner.id, teamId: team.id, isApproved: !approvalRequired } });
    }

    await tx.user.update({ where: { id: owner.id }, data: { organizationId: team.id } });
    await tx.tenantLifecycleAudit.create({
      data: {
        teamId: team.id,
        fromStatus: null,
        toStatus: "ACTIVE",
        action: "TENANT_CREATED",
        reason: `Tenant provisioned and owner assigned: ${owner.email}`,
        actorUserId: ctx.user.id,
      },
    });

    return { success: true, ...team, owner: { id: owner.id, email: owner.email }, approvalPending: approvalRequired, nextStep: "/settings/billing" };
  });
};

export default createTenantHandler;
