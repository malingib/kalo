"use client";

import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import React from "react";
import Link from "next/link";

import type { UserPermissionRole } from "@kalo/prisma/enums";
import { ErrorBoundary } from "@kalo/ui/components/errorBoundary";

import type Shell from "~/shell/Shell";

export type AdminLayoutProps = {
  children: React.ReactNode;
  userRole: UserPermissionRole | "INACTIVE_ADMIN" | undefined;
} & ComponentProps<typeof Shell>;
export default function AdminLayoutAppDirClient({ children }: AdminLayoutProps) {
  const pathname = usePathname();

  const isAppsPage = pathname?.startsWith("/settings/admin/apps");
  return (
    <div className="divide-subtle bg-default mx-auto flex max-w-4xl flex-row divide-y">
      <div className={isAppsPage ? "min-w-0" : "*:flex-1 flex flex-1"}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-subtle bg-subtle px-4 py-3" role="status" aria-label="Platform Admin workspace" data-testid="platform-admin-workspace-banner">
          <div className="flex min-w-0 items-center gap-3">
            <span className="rounded bg-emphasis px-2 py-1 text-xs font-semibold text-inverted">Platform Admin</span>
            <span className="text-sm text-default">You are managing Kalo at platform level.</span>
          </div>
          <Link href="/settings/admin/tenants" className="text-sm font-medium text-emphasis underline-offset-4 hover:underline">
            Back to Platform Dashboard
          </Link>
        </div>
        <ErrorBoundary>{children}</ErrorBoundary>
      </div>
    </div>
  );
}
