import { getUserSession } from "@kalo/features/auth/lib/userFromSessionUtils";
import logger from "@kalo/lib/logger";
import prisma from "@kalo/prisma";
import { setUser as SentrySetUser } from "@sentry/nextjs";
import { TRPCError } from "@trpc/server";
import { middleware } from "../trpc";

export const isAuthed = middleware(async ({ ctx, next }) => {
  const middlewareStart = performance.now();

  const { user, session } = await getUserSession(ctx);

  const middlewareEnd = performance.now();
  logger.debug("Perf:t.isAuthed", middlewareEnd - middlewareStart);

  if (!user || !session) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }

  // Platform administrators must retain access to recover tenant accounts.
  // Every other authenticated request is denied when its active organization
  // is suspended or archived. This is server-side lifecycle enforcement.
  const isPlatformOwner = user.role === "ADMIN" && user.isPlatformManaged === true && user.isAdminSessionActive === true;
  if (!isPlatformOwner && user.organizationId) {
    const tenant = await prisma.team.findFirst({
      where: { id: user.organizationId, isOrganization: true },
      select: { tenantLifecycleStatus: true },
    });

    if (tenant?.tenantLifecycleStatus === "SUSPENDED") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "This organization is suspended. Contact platform support.",
      });
    }

    if (tenant?.tenantLifecycleStatus === "ARCHIVED") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "This organization is archived and cannot access the platform.",
      });
    }
  }

  SentrySetUser({ id: user.id });

  return next({
    ctx: { user, session },
  });
});

export const isAdminMiddleware = isAuthed.unstable_pipe(({ ctx, next }) => {
  const { user } = ctx;
  if (user?.role !== "ADMIN" || user.isPlatformManaged !== true || user.isAdminSessionActive !== true) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({ ctx: { user: user } });
});

// Org admins can be admins or owners
export const isOrgAdminMiddleware = isAuthed.unstable_pipe(({ ctx, next }) => {
  const { user } = ctx;
  if (!user?.organization?.isOrgAdmin) {
    throw new TRPCError({ code: "UNAUTHORIZED" });
  }
  return next({ ctx: { user: user } });
});
