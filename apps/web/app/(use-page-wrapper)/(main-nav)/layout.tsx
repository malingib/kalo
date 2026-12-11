import { setUser as SentrySetUser } from "@sentry/nextjs";
import { cookies, headers } from "next/headers";
import React from "react";

import { getServerSession } from "@kalo/features/auth/lib/getServerSession";
import { redirect } from "next/navigation";

import { buildLegacyRequest } from "@lib/buildLegacyCtx";

import Shell from "~/shell/Shell";

const Layout = async ({ children }: { children: React.ReactNode }) => {
  const session = await getServerSession({ req: buildLegacyRequest(await headers(), await cookies()) });

  // The NextAuth callback can return directly to a requested app route, bypassing
  // the home-page redirect. Enforce the required admin security setup at the
  // authenticated application shell so inactive admins never enter the client workspace.
  if (session?.user?.role === "INACTIVE_ADMIN") {
    const securityPath =
      session.user.inactiveAdminReason === "password"
        ? "/settings/security/password"
        : "/settings/security/two-factor-auth";
    redirect(securityPath);
  }

  // Platform-managed administrators belong in the system-wide admin workspace,
  // never in a tenant/client workspace after successful security verification.
  if (session?.user?.role === "ADMIN" && session.user.isPlatformManaged) {
    redirect("/settings/admin");
  }

  if (session?.user?.id) SentrySetUser({ id: session.user.id });

  return (
    <>
      <Shell withoutMain={true}>{children}</Shell>
    </>
  );
};

export default Layout;
