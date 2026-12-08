"use client";

import { useState } from "react";

import { trpc } from "@kalo/trpc/react";
import { showToast } from "@kalo/ui/components/toast";

type LifecycleStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED";
type Action = "SUSPEND" | "RESTORE" | "ARCHIVE";

export default function TenantLifecycleView() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"ALL" | LifecycleStatus>("ALL");
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [ownerEmail, setOwnerEmail] = useState("");
  const [newTenantName, setNewTenantName] = useState("");
  const [newTenantSlug, setNewTenantSlug] = useState("");
  const [newTenantOwnerEmail, setNewTenantOwnerEmail] = useState("");
  const utils = trpc.useUtils();
  const tenants = trpc.viewer.admin.listTenantLifecycle.useQuery({ search, status });
  const supportSnapshot = trpc.viewer.admin.getTenantSupportSnapshot.useQuery(
    { teamId: selectedTeamId ?? 0 },
    { enabled: selectedTeamId !== null }
  );
  const lifecycleAudit = trpc.viewer.admin.getTenantLifecycleAudit.useQuery(
    { teamId: selectedTeamId ?? 0, limit: 50 },
    { enabled: selectedTeamId !== null }
  );
  const transition = trpc.viewer.admin.transitionTenantLifecycle.useMutation({
    onSuccess: async (result) => {
      showToast(`${result.status === "ACTIVE" ? "Organisation restored" : result.status === "SUSPENDED" ? "Organisation suspended" : "Organisation archived"}`, "success");
      await utils.viewer.admin.listTenantLifecycle.invalidate();
      await utils.viewer.admin.getTenantLifecycleAudit.invalidate();
    },
    onError: (error) => showToast(error.message, "error"),
  });
  const createTenant = trpc.viewer.admin.createTenant.useMutation({
    onSuccess: async (result) => {
      showToast(`Tenant created: ${result.name}. ${result.approvalPending ? "Platform booking approval is required; the owner can complete billing next." : "The owner can complete billing next."}`, "success");
      setNewTenantName("");
      setNewTenantSlug("");
      setNewTenantOwnerEmail("");
      await utils.viewer.admin.listTenantLifecycle.invalidate();
    },
    onError: (error) => showToast(error.message, "error"),
  });
  const retryDomainCleanup = trpc.viewer.admin.retryTenantDomainCleanup.useMutation({
    onSuccess: async (result) => {
      showToast("Domain cleanup: " + result.removed + " removed, " + result.failed.length + " failed.", result.failed.length ? "error" : "success");
      await utils.viewer.admin.getTenantSupportSnapshot.invalidate();
      await utils.viewer.admin.getTenantLifecycleAudit.invalidate();
    },
    onError: (error) => showToast(error.message, "error"),
  });
  const setTenantApproval = trpc.viewer.admin.setTenantApproval.useMutation({
    onSuccess: async (result) => {
      showToast(result.approved ? "Tenant booking access approved" : "Tenant booking approval revoked", "success");
      await utils.viewer.admin.getTenantSupportSnapshot.invalidate();
      await utils.viewer.admin.getTenantLifecycleAudit.invalidate();
    },
    onError: (error) => showToast(error.message, "error"),
  });
  const assignOwner = trpc.viewer.admin.assignTenantOwner.useMutation({
    onSuccess: async (result) => {
      showToast(`Owner assigned: ${result.owner.email}`, "success");
      setOwnerEmail("");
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
    transition.mutate({ teamId, action, ...(reason ? { reason } : {}) });
  };

  return (
    <div className="space-y-5">
      <section className="border-subtle space-y-3 rounded-md border p-4">
        <div>
          <h2 className="font-semibold">Provision a tenant</h2>
          <p className="text-subtle text-sm">Create an isolated organisation workspace, assign its first owner, and provision the organisation profile. The owner can activate a subscription after signing in.</p>
        </div>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          createTenant.mutate({ name: newTenantName.trim(), ...(newTenantSlug.trim() ? { slug: newTenantSlug.trim() } : {}), ownerEmail: newTenantOwnerEmail.trim() });
        }}>
          <label className="text-sm">Organisation name<input required minLength={2} maxLength={100} value={newTenantName} onChange={(event) => setNewTenantName(event.target.value)} className="border-subtle bg-default mt-1 block w-full rounded-md border px-3 py-2" /></label>
          <label className="text-sm">URL slug (optional)<input value={newTenantSlug} onChange={(event) => setNewTenantSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} placeholder="company-name" className="border-subtle bg-default mt-1 block w-full rounded-md border px-3 py-2" /></label>
          <label className="text-sm sm:col-span-2">Existing Kalo owner account email<input required type="email" value={newTenantOwnerEmail} onChange={(event) => setNewTenantOwnerEmail(event.target.value)} placeholder="owner@example.com" className="border-subtle bg-default mt-1 block w-full rounded-md border px-3 py-2" /></label>
          <div className="sm:col-span-2"><button type="submit" disabled={createTenant.isPending || !newTenantName.trim() || !newTenantOwnerEmail.trim()} className="rounded-md bg-emphasis px-3 py-2 text-sm font-medium text-emphasis-foreground disabled:opacity-50">{createTenant.isPending ? "Provisioning…" : "Create tenant and assign owner"}</button></div>
        </form>
      </section>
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
                  <div className="mt-1 text-xs text-subtle">
                    Owner: {tenant.members.length
                      ? tenant.members.map(({ user }) => user.name || user.email).join(", ")
                      : "Not assigned"}
                  </div>
                  {tenant.organizationDomains.length ? (
                    <div className="mt-1 space-y-0.5 text-xs">
                      {tenant.organizationDomains.map((domain) => (
                        <div key={domain.domain} className="text-subtle">
                          {domain.domain}{domain.isPrimary ? " · Primary" : ""} · {domain.status}
                        </div>
                      ))}
                    </div>
                  ) : null}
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
                    <button className="underline" onClick={() => setSelectedTeamId(selectedTeamId === tenant.id ? null : tenant.id)}>
                      {selectedTeamId === tenant.id ? "Hide history" : "History"}
                    </button>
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
      {selectedTeamId !== null ? (
        <section className="border-subtle space-y-3 rounded-md border p-4" aria-label="Read-only tenant support view">
          <h2 className="font-semibold">Tenant support view · read only</h2>
          {supportSnapshot.isLoading ? <p className="text-subtle text-sm">Loading tenant details…</p> : null}
          {supportSnapshot.error ? <p role="alert" className="text-red-600 text-sm">{supportSnapshot.error.message}</p> : null}
          {supportSnapshot.data ? <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div><p className="text-subtle">Business profile</p><p className="font-medium">{supportSnapshot.data.configuration.businessName || "Not configured"}</p></div>
            <div><p className="text-subtle">Accepted members</p><p className="font-medium">{supportSnapshot.data.members.length}</p></div>
            <div><p className="text-subtle">Booking approval</p><p className="font-medium">{supportSnapshot.data.configuration.vendorApproved ? "Approved" : "Awaiting platform approval"}</p></div>
            <div><p className="text-subtle">Vendor profile status</p><p className="font-medium">{supportSnapshot.data.configuration.vendorActive ? "Active" : "Inactive"}</p></div>
            <div><p className="text-subtle">Booking payment receiver</p><p className="font-medium">{supportSnapshot.data.configuration.hasBookingReceiver ? "Configured" : "Not configured"}</p></div>
            <div><p className="text-subtle">Tenant SMTP</p><p className="font-medium">{supportSnapshot.data.configuration.hasTenantSmtp ? "Configured" : "Not configured (platform fallback)"}</p></div>
            <div><p className="text-subtle">Subscription</p><p className="font-medium">{supportSnapshot.data.subscription ? `${supportSnapshot.data.subscription.planName} · ${supportSnapshot.data.subscription.status} · KES ${supportSnapshot.data.subscription.amountKes}` : "No subscription record"}</p></div>
            <div><p className="text-subtle">Domains</p><p className="font-medium">{supportSnapshot.data.domains.length ? supportSnapshot.data.domains.map((domain) => `${domain.domain} (${domain.status})`).join(", ") : "No custom domains"}</p></div>
            <div className="sm:col-span-2"><p className="text-subtle">Staff</p>{supportSnapshot.data.members.map((member) => <p key={member.user.id}>{member.user.name || member.user.email} · {member.user.email} · {member.role}</p>)}</div>
            <div className="sm:col-span-2"><p className="text-subtle">Pending staff invitations</p>{supportSnapshot.data.invitations.length ? supportSnapshot.data.invitations.map((invite) => <p key={invite.email}>{invite.email} · {invite.role} · expires {new Date(invite.expires).toLocaleString()}</p>) : <p className="text-subtle">None</p>}</div>
          </div> : null}
          {supportSnapshot.data?.status === "ARCHIVED" && supportSnapshot.data.domains.length > 0 ? (
            <button type="button" disabled={retryDomainCleanup.isPending} onClick={() => {
              if (window.confirm("Retry detaching every remaining custom domain for this archived tenant?")) {
                retryDomainCleanup.mutate({ teamId: selectedTeamId! });
              }
            }} className="rounded-md border border-subtle px-3 py-2 text-sm font-medium disabled:opacity-50">
              {retryDomainCleanup.isPending ? "Retrying domain cleanup…" : "Retry archived-domain cleanup"}
            </button>
          ) : null}
          {supportSnapshot.data ? <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={setTenantApproval.isPending}
              onClick={() => {
                const approved = !supportSnapshot.data.configuration.vendorApproved;
                const reason = window.prompt(approved ? "Reason for approving tenant booking access:" : "Reason for revoking tenant booking approval:");
                if (!reason?.trim()) return;
                if (window.confirm(approved ? "Approve this tenant for public booking?" : "Revoke this tenant's booking approval?")) {
                  setTenantApproval.mutate({ teamId: selectedTeamId!, approved, reason: reason.trim() });
                }
              }}
              className="rounded-md border border-subtle px-3 py-2 text-sm font-medium disabled:opacity-50"
            >
              {setTenantApproval.isPending ? "Saving…" : supportSnapshot.data.configuration.vendorApproved ? "Revoke booking approval" : "Approve booking access"}
            </button>
          </div> : null}
          <p className="text-subtle text-xs">Support visibility only. Credentials and secrets are never exposed and this view cannot act as the tenant.</p>
        </section>
      ) : null}
      {selectedTeamId !== null ? (
        <section className="border-subtle space-y-3 rounded-md border p-4" aria-label="Tenant lifecycle audit history">
          <h2 className="font-semibold">Lifecycle audit history</h2>
          <form
            className="flex flex-wrap items-end gap-2 border-subtle border-b pb-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (selectedTeamId && ownerEmail.trim()) assignOwner.mutate({ teamId: selectedTeamId, email: ownerEmail.trim() });
            }}
          >
            <label className="min-w-0 flex-1 text-sm">
              Assign organisation owner by account email
              <input
                type="email"
                required
                value={ownerEmail}
                onChange={(event) => setOwnerEmail(event.target.value)}
                placeholder="owner@example.com"
                className="border-subtle bg-default mt-1 block w-full rounded-md border px-3 py-2"
              />
            </label>
            <button type="submit" disabled={assignOwner.isPending || !ownerEmail.trim()} className="rounded-md bg-emphasis px-3 py-2 text-sm font-medium text-emphasis-foreground disabled:opacity-50">
              {assignOwner.isPending ? "Assigning…" : "Assign owner"}
            </button>
          </form>
          {assignOwner.error ? <p role="alert" className="text-red-600 text-sm">{assignOwner.error.message}</p> : null}
          {lifecycleAudit.isLoading ? <p className="text-subtle">Loading audit history…</p> : null}
          {lifecycleAudit.error ? <p role="alert" className="text-red-600">{lifecycleAudit.error.message}</p> : null}
          {!lifecycleAudit.isLoading && lifecycleAudit.data?.length === 0 ? <p className="text-subtle text-sm">No lifecycle transitions recorded.</p> : null}
          <ol className="divide-subtle divide-y">
            {(lifecycleAudit.data ?? []).map((event) => (
              <li key={event.id} className="py-3 text-sm">
                <div className="font-medium">{event.fromStatus ?? "Created"} → {event.toStatus} · {event.action}</div>
                <div className="text-subtle">{new Date(event.createdAt).toLocaleString()} · Actor #{event.actorUserId}</div>
                {event.reason ? <p className="mt-1">{event.reason}</p> : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      <p className="text-subtle text-xs">Actions require confirmation and a reason for suspension or archival. Every status transition is recorded in the database audit log.</p>
    </div>
  );
}
