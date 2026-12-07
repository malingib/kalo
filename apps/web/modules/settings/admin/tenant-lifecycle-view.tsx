"use client";

import { useState } from "react";

import { trpc } from "@kalo/trpc/react";
import { showToast } from "@kalo/ui/components/toast";

type LifecycleStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED";
type Action = "SUSPEND" | "RESTORE" | "ARCHIVE";

export default function TenantLifecycleView() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | LifecycleStatus>("ALL");
  const utils = trpc.useUtils();
  const tenants = trpc.viewer.admin.listTenantLifecycle.useQuery({ search, status });
  const audit = trpc.viewer.admin.getTenantLifecycleAudit.useQuery(
    { teamId: 0, limit: 20 },
    { enabled: false }
  );
  const transition = trpc.viewer.admin.transitionTenantLifecycle.useMutation({
    onSuccess: async (result) => {
      showToast(`${result.status === "ACTIVE" ? "Organisation restored" : result.status === "SUSPENDED" ? "Organisation suspended" : "Organisation archived"}`, "success");
      await utils.viewer.admin.listTenantLifecycle.invalidate();
      await utils.viewer.admin.getTenantLifecycleAudit.invalidate();
    },
    onError: (error) => showToast(error.message, "error"),
  });

  const act = (teamId: number, action: Action, name: string) => {
    const reason = action === "RESTORE" ? undefined : window.prompt(`Enter the reason to ${action.toLowerCase()} ${name}:`);
    if (action !== "RESTORE" && !reason?.trim()) return;
    const verb = action.toLowerCase();
    if (!window.confirm(`Confirm you want to ${verb} ${name}?`)) return;
    transition.mutate({ teamId, action, reason });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          aria-label="Search organisations"
          className="border-subtle bg-default min-w-0 flex-1 rounded-md border px-3 py-2"
          placeholder="Search by organisation or slug"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          aria-label="Filter lifecycle status"
          className="border-subtle bg-default rounded-md border px-3 py-2"
          value={status}
          onChange={(event) => setStatus(event.target.value as typeof status)}
        >
          <option value="ALL">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {tenants.isLoading ? <p className="text-subtle">Loading organisations…</p> : null}
      {tenants.error ? <p role="alert" className="text-red-600">{tenants.error.message}</p> : null}

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-subtle border-b text-subtle">
            <tr>
              <th className="px-3 py-3 font-medium">Organisation</th>
              <th className="px-3 py-3 font-medium">Status</th>
              <th className="px-3 py-3 font-medium">Reason / lifecycle date</th>
              <th className="px-3 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-subtle divide-y">
            {(tenants.data ?? []).map((tenant) => (
              <tr key={tenant.id}>
                <td className="px-3 py-3">
                  <div className="font-medium">{tenant.name}</div>
                  <div className="text-subtle text-xs">{tenant.slug ? `/${tenant.slug}` : `ID ${tenant.id}`}</div>
                </td>
                <td className="px-3 py-3">
                  <span className="rounded px-2 py-1 text-xs font-medium ring-1 ring-inset ring-current">{tenant.tenantLifecycleStatus}</span>
                </td>
                <td className="px-3 py-3">
                  <div>{tenant.tenantSuspensionReason ?? "—"}</div>
                  <div className="text-subtle text-xs">
                    {tenant.tenantSuspendedAt ? new Date(tenant.tenantSuspendedAt).toLocaleString() : tenant.tenantArchivedAt ? new Date(tenant.tenantArchivedAt).toLocaleString() : ""}
                  </div>
                </td>
                <td className="px-3 py-3">
                  <div className="flex flex-wrap gap-2">
                    {tenant.tenantLifecycleStatus === "ACTIVE" ? (
                      <button className="text-red-600 underline" disabled={transition.isPending} onClick={() => act(tenant.id, "SUSPEND", tenant.name)}>Suspend</button>
                    ) : null}
                    {tenant.tenantLifecycleStatus !== "ACTIVE" ? (
                      <button className="text-primary underline" disabled={transition.isPending} onClick={() => act(tenant.id, "RESTORE", tenant.name)}>Restore</button>
                    ) : null}
                    {tenant.tenantLifecycleStatus !== "ARCHIVED" ? (
                      <button className="text-red-600 underline" disabled={transition.isPending} onClick={() => act(tenant.id, "ARCHIVE", tenant.name)}>Archive</button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
            {!tenants.isLoading && tenants.data?.length === 0 ? (
              <tr><td colSpan={4} className="text-subtle px-3 py-8 text-center">No organisations found.</td></tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <p className="text-subtle text-xs">Actions require confirmation and a reason for suspension or archival. Every status transition is recorded in the database audit log.</p>
    </div>
  );
}
