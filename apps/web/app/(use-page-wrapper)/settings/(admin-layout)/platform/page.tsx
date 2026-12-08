"use client";

import React, { useEffect, useState } from "react";
import { trpc } from "@kalo/trpc/react";

interface SubscriptionPlan {
  slug: string;
  label: string;
  maxServices: number;
  feePercent: number;
}

const DEFAULT_PLANS: SubscriptionPlan[] = [
  { slug: "basic", label: "Basic", maxServices: 3, feePercent: 5 },
  { slug: "pro", label: "Pro", maxServices: 20, feePercent: 2 },
  { slug: "enterprise", label: "Enterprise", maxServices: 999, feePercent: 1 },
];

export default function PlatformSettingsPage() {
  const utils = trpc.useUtils();
  const settingsQuery = trpc.viewer.admin.getPlatformSettings.useQuery({});
  const vendorsQuery = trpc.viewer.vendor.listVendors.useQuery();
  const updateVendorStatus = trpc.viewer.vendor.updateVendorStatus.useMutation({
    onSuccess: async () => { await vendorsQuery.refetch(); },
  });
  const saveSettings = trpc.viewer.admin.updatePlatformSettings.useMutation({
    onSuccess: async () => {
      setPlatformPasskey("");
      setSmtpPassword("");
      await utils.viewer.admin.getPlatformSettings.invalidate();
    },
  });
  const testSmtp = trpc.viewer.admin.testPlatformSmtp.useMutation();
  const [fee, setFee] = useState(3);
  const [requireApproval, setRequireApproval] = useState(true);
  const [centralWaEnabled, setCentralWaEnabled] = useState(false);
  const [centralWaPhone, setCentralWaPhone] = useState("");
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_PLANS);
  const [platformShortcode, setPlatformShortcode] = useState("");
  const [platformShortcodeType, setPlatformShortcodeType] = useState<"PAYBILL" | "BUY_GOODS">("PAYBILL");
  const [platformTillNumber, setPlatformTillNumber] = useState("");
  const [platformPasskey, setPlatformPasskey] = useState("");
  const [hasPlatformPasskey, setHasPlatformPasskey] = useState(false);
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUsername, setSmtpUsername] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [smtpFromEmail, setSmtpFromEmail] = useState("");
  const [smtpFromName, setSmtpFromName] = useState("Kalo");
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [hasSmtpPassword, setHasSmtpPassword] = useState(false);
  useEffect(() => {
    const settings = settingsQuery.data;
    if (!settings) return;
    setFee(settings.platformFeePercent);
    setRequireApproval(settings.requireVendorApproval);
    setCentralWaEnabled(settings.centralWhatsappEnabled);
    setCentralWaPhone(settings.centralWhatsappPhone ?? "");
    setPlans((settings.subscriptionPlans as unknown as SubscriptionPlan[] | null) ?? DEFAULT_PLANS);
    setPlatformShortcode(settings.platformMpesaShortcode ?? "");
    setPlatformShortcodeType(settings.platformMpesaShortcodeType === "BUY_GOODS" ? "BUY_GOODS" : "PAYBILL");
    setPlatformTillNumber(settings.platformMpesaTillNumber ?? "");
    setHasPlatformPasskey(Boolean(settings.hasPlatformMpesaPasskey));
    setSmtpHost(settings.platformSmtpHost ?? "");
    setSmtpPort(String(settings.platformSmtpPort ?? 587));
    setSmtpUsername(settings.platformSmtpUsername ?? "");
    setSmtpFromEmail(settings.platformSmtpFromEmail ?? "");
    setSmtpFromName(settings.platformSmtpFromName ?? "Kalo");
    setSmtpSecure(Boolean(settings.platformSmtpSecure));
    setHasSmtpPassword(Boolean(settings.hasPlatformSmtpPassword));
  }, [settingsQuery.data]);

  const handleSave = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    saveSettings.mutate({
      platformFeePercent: fee,
      platformFeeCurrency: "KES",
      subscriptionPlans: plans,
      requireVendorApproval: requireApproval,
      centralWhatsappEnabled: centralWaEnabled,
      centralWhatsappPhone: centralWaPhone.trim() || null,
      platformMpesaShortcode: platformShortcode.trim() || null,
      platformMpesaShortcodeType: platformShortcodeType,
      platformMpesaTillNumber: platformTillNumber.trim() || null,
      ...(platformPasskey.trim() ? { platformMpesaPasskey: platformPasskey.trim() } : {}),
      platformSmtpHost: smtpHost.trim() || null,
      platformSmtpPort: smtpPort.trim() ? Number(smtpPort) : null,
      platformSmtpUsername: smtpUsername.trim() || null,
      ...(smtpPassword.trim() ? { platformSmtpPassword: smtpPassword.trim() } : {}),
      platformSmtpFromEmail: smtpFromEmail.trim() || null,
      platformSmtpFromName: smtpFromName.trim() || null,
      platformSmtpSecure: smtpSecure,
    });
  };

  return (
    <div className="mx-auto max-w-4xl p-6 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">⚙️ Platform Settings</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Global configuration for the platform. Only accessible by the Super Admin.
        </p>
      </div>

      {settingsQuery.isLoading && <p className="text-sm text-gray-500">Loading platform settings…</p>}
      {settingsQuery.isError && <p role="alert" className="text-sm text-red-600">Could not load platform settings.</p>}
      {saveSettings.isSuccess && <p role="status" className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">Platform settings saved.</p>}
      {saveSettings.isError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{saveSettings.error.message}</p>}

      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow dark:border-gray-700 dark:bg-gray-800 space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Vendor access management</h2>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Review vendor approval and suspend or reactivate access without deleting business data.</p>
        </div>
        {vendorsQuery.isLoading && <p className="text-sm text-gray-500">Loading vendors…</p>}
        {vendorsQuery.isError && <p role="alert" className="text-sm text-red-600">Could not load vendor accounts.</p>}
        {updateVendorStatus.isError && <p role="alert" className="text-sm text-red-600">{updateVendorStatus.error.message}</p>}
        {vendorsQuery.data?.length === 0 && <p className="text-sm text-gray-500">No vendor accounts yet.</p>}
        {vendorsQuery.data && vendorsQuery.data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-gray-200 text-xs text-gray-500 dark:border-gray-700">
                <th className="py-2 pr-3">Business / Account</th><th className="py-2 pr-3">Plan</th><th className="py-2 pr-3">Approval</th><th className="py-2 pr-3">Access</th><th className="py-2">Action</th>
              </tr></thead>
              <tbody>
                {vendorsQuery.data.map((vendor) => (
                  <tr key={vendor.userId} className="border-b border-gray-100 dark:border-gray-700">
                    <td className="py-3 pr-3">
                      <p className="font-medium text-gray-900 dark:text-white">{vendor.businessName || vendor.user.name || "Unnamed business"}</p>
                      <p className="text-xs text-gray-500">{vendor.user.email}</p>
                    </td>
                    <td className="py-3 pr-3 capitalize">{vendor.planSlug}</td>
                    <td className="py-3 pr-3">{vendor.isApproved ? "Approved" : "Pending"}</td>
                    <td className="py-3 pr-3">{vendor.isActive ? "Active" : "Suspended"}</td>
                    <td className="py-3">
                      <button
                        type="button"
                        disabled={updateVendorStatus.isPending}
                        onClick={() => updateVendorStatus.mutate({ vendorUserId: vendor.userId, isActive: !vendor.isActive })}
                        className={`rounded-md border px-3 py-1.5 text-xs font-medium disabled:opacity-50 ${vendor.isActive ? "border-red-300 text-red-700 hover:bg-red-50" : "border-green-300 text-green-700 hover:bg-green-50"}`}
                      >
                        {updateVendorStatus.isPending ? "Saving…" : vendor.isActive ? "Suspend" : "Reactivate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <form onSubmit={handleSave} className="space-y-8">
        {/* ── Monetisation ───────────────────────────────── */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">💰 Monetisation & Fees</h2>

          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Platform Commission (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={fee}
                onChange={(e) => setFee(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
              <p className="text-xs text-gray-500 mt-1">Deducted from every completed booking payment before vendor payout.</p>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Subscription Plans</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-left text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                    <th className="pb-2 pr-4">Plan</th>
                    <th className="pb-2 pr-4">Max Services</th>
                    <th className="pb-2">Fee %</th>
                  </tr>
                </thead>
                <tbody>
                  {plans.map((plan, i) => (
                    <tr key={plan.slug} className="border-b border-gray-100 dark:border-gray-700">
                      <td className="py-2 pr-4 font-medium text-gray-900 dark:text-white">{plan.label}</td>
                      <td className="py-2 pr-4">
                        <input
                          type="number"
                          value={plan.maxServices}
                          onChange={(e) => {
                            const updated = [...plans];
                            updated[i] = { ...plan, maxServices: Number(e.target.value) };
                            setPlans(updated);
                          }}
                          className="w-20 rounded border border-gray-300 dark:border-gray-600 px-2 py-1 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        />
                      </td>
                      <td className="py-2">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={0.5}
                          value={plan.feePercent}
                          onChange={(e) => {
                            const updated = [...plans];
                            updated[i] = { ...plan, feePercent: Number(e.target.value) };
                            setPlans(updated);
                          }}
                          className="w-20 rounded border border-gray-300 dark:border-gray-600 px-2 py-1 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* ── Vendor Onboarding ──────────────────────────── */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">🏪 Vendor Onboarding</h2>
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={requireApproval}
              onChange={(e) => setRequireApproval(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-black focus:ring-0"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              Require admin approval before a vendor goes live
            </span>
          </label>
        </section>

        {/* ── Master Daraja (Platform M-Pesa) ───────────── */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Platform M-Pesa receiving account</h2>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Used only for Kalo subscriptions and platform charges. Booking payments continue to use each tenant's own receiving account.
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              Business shortcode
              <input value={platformShortcode} onChange={(e) => setPlatformShortcode(e.target.value.replace(/\\D/g, "").slice(0, 10))} inputMode="numeric" autoComplete="off" className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
            </label>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
              STK payment type
              <select value={platformShortcodeType} onChange={(e) => setPlatformShortcodeType(e.target.value as "PAYBILL" | "BUY_GOODS")} className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white">
                <option value="PAYBILL">Paybill</option>
                <option value="BUY_GOODS">Buy Goods / Till</option>
              </select>
            </label>
            {platformShortcodeType === "BUY_GOODS" && (
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Buy Goods Till number
                <input value={platformTillNumber} onChange={(e) => setPlatformTillNumber(e.target.value.replace(/\D/g, "").slice(0, 10))} inputMode="numeric" autoComplete="off" placeholder="Platform receiving Till number" className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
              </label>
            )}
          </div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            Daraja passkey
            <input type="password" value={platformPasskey} onChange={(e) => setPlatformPasskey(e.target.value)} autoComplete="new-password" placeholder={hasPlatformPasskey ? "Saved securely — leave blank to keep current" : "Enter platform passkey"} className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
            <span className="mt-1 block text-xs text-gray-500">Status: {hasPlatformPasskey ? "Passkey saved" : "Not configured"}. Consumer key, consumer secret and callback signing secret remain server-side deployment secrets.</span>
          </label>
        </section>

        {/* ── Platform SMTP ──────────────────────────────── */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Platform email delivery (SMTP)</h2>
          <p className="text-sm text-gray-600 dark:text-gray-300">Used for platform account, billing and administrative messages. Tenant booking notifications can use tenant SMTP independently.</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">SMTP host<input value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} placeholder="smtp.example.com" className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Port<input type="number" min={1} max={65535} value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">SMTP username<input value={smtpUsername} onChange={(e) => setSmtpUsername(e.target.value)} autoComplete="off" className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">SMTP password<input type="password" value={smtpPassword} onChange={(e) => setSmtpPassword(e.target.value)} autoComplete="new-password" placeholder={hasSmtpPassword ? "Saved securely — leave blank to keep current" : "Enter SMTP password"} className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /><span className="text-xs text-gray-500">{hasSmtpPassword ? "Password saved" : "No password saved"}</span></label>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">From email<input type="email" value={smtpFromEmail} onChange={(e) => setSmtpFromEmail(e.target.value)} placeholder="notifications@example.com" className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">From name<input value={smtpFromName} onChange={(e) => setSmtpFromName(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
          </div>
          <label className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300"><input type="checkbox" checked={smtpSecure} onChange={(e) => setSmtpSecure(e.target.checked)} /> Use implicit TLS (typically port 465)</label>
          {testSmtp.isSuccess && <p role="status" className="text-sm text-green-700">Test email delivered to {testSmtp.data.recipient}.</p>}
          {testSmtp.isError && <p role="alert" className="text-sm text-red-600">{testSmtp.error.message}</p>}
          <div className="flex justify-end">
            <button type="button" onClick={() => testSmtp.mutate()} disabled={testSmtp.isPending || settingsQuery.isLoading} className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-800 disabled:opacity-50 dark:border-gray-600 dark:text-gray-100">
              {testSmtp.isPending ? "Testing SMTP…" : "Send test email to my account"}
            </button>
          </div>
        </section>

        {/* ── Central WhatsApp Gateway ───────────────────── */}
        <section className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">📱 Central WhatsApp Gateway</h2>
          <p className="text-xs text-gray-500">
            A single shared WhatsApp number for all vendors. Customers can discover any vendor from one chat.
            Individual Pro vendors can also pair their own dedicated WhatsApp line.
          </p>

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={centralWaEnabled}
              onChange={(e) => setCentralWaEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-black focus:ring-0"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">Enable central WhatsApp discovery line</span>
          </label>

          {centralWaEnabled && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Platform WhatsApp Phone Number (+254...)
              </label>
              <input
                type="text"
                value={centralWaPhone}
                onChange={(e) => setCentralWaPhone(e.target.value)}
                placeholder="+254 700 000 000"
                className="mt-1 w-64 rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
          )}
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={settingsQuery.isLoading || settingsQuery.isError || saveSettings.isPending}
            className="px-6 py-2 bg-black dark:bg-white text-white dark:text-black font-semibold rounded-lg text-sm hover:opacity-90 transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saveSettings.isPending ? "Saving…" : "Save Platform Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
