"use client";

import { trpc } from "@kalo/trpc/react";
import React, { useEffect, useState } from "react";

type Day = { day: number; label: string; open: string; close: string; closed: boolean };
type Faq = { question: string; answer: string };

const DAYS: Day[] = [
  { day: 0, label: "Sunday",    open: "08:00", close: "17:00", closed: true  },
  { day: 1, label: "Monday",    open: "08:00", close: "19:00", closed: false },
  { day: 2, label: "Tuesday",   open: "08:00", close: "19:00", closed: false },
  { day: 3, label: "Wednesday", open: "08:00", close: "19:00", closed: false },
  { day: 4, label: "Thursday",  open: "08:00", close: "19:00", closed: false },
  { day: 5, label: "Friday",    open: "08:00", close: "19:00", closed: false },
  { day: 6, label: "Saturday",  open: "09:00", close: "17:00", closed: false },
];

export default function VendorProfileSettingsPage() {
  const utils = trpc.useUtils();
  const profileQuery = trpc.viewer.vendor.getProfile.useQuery({});
  const saveProfile = trpc.viewer.vendor.upsertProfile.useMutation({
    onSuccess: async () => {
      setSmtpPassword("");
      setSaved(true);
      await utils.viewer.vendor.getProfile.invalidate();
    },
  });
  // ── Storefront ──────────────────────────────────────────
  const [businessName, setBusinessName]   = useState("");
  const [slug, setSlug]                   = useState("");
  const [bio, setBio]                     = useState("");
  const [locationText, setLocationText]   = useState("");

  // ── M-Pesa ──────────────────────────────────────────────
  const [tillNumber, setTillNumber]       = useState("");
  const [paybill, setPaybill]             = useState("");
  const [accountName, setAccountName]     = useState("");
  const [payoutPhone, setPayoutPhone]     = useState("");
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUsername, setSmtpUsername] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [smtpFromEmail, setSmtpFromEmail] = useState("");
  const [smtpFromName, setSmtpFromName] = useState("");
  const [smtpSecure, setSmtpSecure] = useState(false);

  // ── WhatsApp ─────────────────────────────────────────────
  const [waEnabled, setWaEnabled]         = useState(false);
  const [waApiKey, setWaApiKey] = useState("");
  const [waWebhookSecret, setWaWebhookSecret] = useState("");
  const [waConnection, setWaConnection] = useState<"loading" | "connected" | "disconnected">("loading");
  const [waWebhookPath, setWaWebhookPath] = useState("");
  const [waIntegrationError, setWaIntegrationError] = useState("");
  const [waIntegrationBusy, setWaIntegrationBusy] = useState(false);
  const [greeting, setGreeting]           = useState("Sasa! Welcome to [Your Business Name]!\n\nHow can we help you today?");
  const [offlineMsg, setOfflineMsg]       = useState("Sorry, we are currently offline. We'll be back soon!");
  const [autoConfirm, setAutoConfirm]     = useState(false);
  const [faqs, setFaqs]                   = useState<Faq[]>([{ question: "", answer: "" }]);

  // ── Operating Hours ──────────────────────────────────────
  const [hours, setHours]                 = useState<Day[]>(DAYS);

  const [saved, setSaved]                 = useState(false);
  const [activeTab, setActiveTab]         = useState<"storefront" | "mpesa" | "email" | "domains" | "whatsapp" | "hours" | "plan" | "staff">("storefront");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffRole, setStaffRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const staffQuery = trpc.viewer.vendor.listTenantStaff.useQuery(undefined, { enabled: activeTab === "staff" });
  const inviteStaff = trpc.viewer.vendor.inviteTenantStaff.useMutation({ onSuccess: async () => { setStaffEmail(""); await staffQuery.refetch(); } });
  const [domainInput, setDomainInput] = useState("");
  const [domainVerification, setDomainVerification] = useState<{ name: string; value: string; domain: string; dnsType: string; dnsValue: string } | null>(null);
  const domainsQuery = trpc.viewer.vendor.listOrganizationDomains.useQuery(undefined, { enabled: profileQuery.isSuccess });
  const registerDomain = trpc.viewer.vendor.registerOrganizationDomain.useMutation({
    onSuccess: async (result) => {
      setDomainVerification({ name: result.verification.name, value: result.verification.value, domain: result.domain, dnsType: result.dnsRecord.type, dnsValue: result.dnsRecord.value });
      setDomainInput("");
      await domainsQuery.refetch();
    },
  });
  const verifyDomain = trpc.viewer.vendor.verifyOrganizationDomain.useMutation({ onSuccess: async () => { setDomainVerification(null); await domainsQuery.refetch(); } });
  const setPrimaryDomain = trpc.viewer.vendor.setPrimaryOrganizationDomain.useMutation({ onSuccess: async () => { await domainsQuery.refetch(); } });
  const removeDomain = trpc.viewer.vendor.removeOrganizationDomain.useMutation({ onSuccess: async () => { await domainsQuery.refetch(); } });
  const testSmtp = trpc.viewer.vendor.testSmtp.useMutation();
  const [planSlug, setPlanSlug] = useState<"starter" | "basic" | "professional" | "business">("starter");
  const [subscriptionPhone, setSubscriptionPhone] = useState("");
  const [subscriptionBusy, setSubscriptionBusy] = useState(false);
  const [subscriptionMessage, setSubscriptionMessage] = useState("");
  const [subscriptionError, setSubscriptionError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/whatsapp/integration", { credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load MobiWave WA connection status.");
        return response.json() as Promise<{ connected: boolean }>;
      })
      .then((data) => { if (!cancelled) setWaConnection(data.connected ? "connected" : "disconnected"); })
      .catch(() => { if (!cancelled) { setWaConnection("disconnected"); setWaIntegrationError("Connection status could not be loaded."); } });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const profile = profileQuery.data;
    if (!profile) return;
    setBusinessName(profile.businessName ?? "");
    setSlug(profile.businessSlug ?? "");
    setBio(profile.businessBio ?? "");
    setLocationText(profile.locationText ?? "");
    setTillNumber(profile.mpesaTillNumber ?? "");
    setPaybill(profile.mpesaPaybill ?? "");
    setAccountName(profile.mpesaAccountName ?? "");
    setPayoutPhone(profile.mpesaPayoutPhone ?? "");
    setSmtpHost(profile.smtpHost ?? "");
    setSmtpPort(String(profile.smtpPort ?? 587));
    setSmtpUsername(profile.smtpUsername ?? "");
    setSmtpFromEmail(profile.smtpFromEmail ?? "");
    setSmtpFromName(profile.smtpFromName ?? "");
    setSmtpSecure(Boolean(profile.smtpSecure));
    setWaEnabled(profile.whatsappEnabled);
    setPlanSlug((["starter", "basic", "professional", "business"].includes(profile.planSlug) ? profile.planSlug : "starter") as "starter" | "basic" | "professional" | "business");
    setGreeting(profile.whatsappGreeting ?? "");
    setOfflineMsg(profile.whatsappOfflineMessage ?? "");
    setAutoConfirm(profile.whatsappAutoConfirm);
    setFaqs((profile.whatsappFaqJson as unknown as Faq[] | null) ?? []);
    if (profile.operatingHoursJson) {
      setHours(DAYS.map((day) => {
        const savedDay = (profile.operatingHoursJson as unknown as Day[]).find((item) => item.day === day.day);
        return savedDay ? { ...day, ...savedDay } : day;
      }));
    }
  }, [profileQuery.data]);

  const connectMobiWave = async () => {
    setWaIntegrationBusy(true);
    setWaIntegrationError("");
    setWaWebhookPath("");
    try {
      const response = await fetch("/api/whatsapp/integration", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: waApiKey, webhookSecret: waWebhookSecret }),
      });
      const result = await response.json() as { message?: string; connected?: boolean; webhookPath?: string };
      if (!response.ok) throw new Error(result.message || "Could not connect MobiWave WA.");
      setWaConnection("connected");
      setWaWebhookPath(result.webhookPath || "");
      setWaApiKey("");
      setWaWebhookSecret("");
    } catch (error) {
      setWaIntegrationError(error instanceof Error ? error.message : "Could not connect MobiWave WA.");
    } finally {
      setWaIntegrationBusy(false);
    }
  };

  const disconnectMobiWave = async () => {
    setWaIntegrationBusy(true);
    setWaIntegrationError("");
    try {
      const response = await fetch("/api/whatsapp/integration", { method: "DELETE", credentials: "same-origin" });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message || "Could not disconnect MobiWave WA.");
      setWaConnection("disconnected");
      setWaWebhookPath("");
    } catch (error) {
      setWaIntegrationError(error instanceof Error ? error.message : "Could not disconnect MobiWave WA.");
    } finally {
      setWaIntegrationBusy(false);
    }
  };

  const handlePlanChange = async () => {
    setSubscriptionBusy(true);
    setSubscriptionError("");
    setSubscriptionMessage("");
    try {
      const response = await fetch("/api/mpesa/vendor-subscription", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planSlug, phoneNumber: subscriptionPhone }),
      });
      const result = await response.json() as { message?: string };
      if (!response.ok) throw new Error(result.message || "Could not start vendor subscription.");
      setSubscriptionMessage(result.message || "Subscription request accepted.");
      await profileQuery.refetch();
    } catch (error) {
      setSubscriptionError(error instanceof Error ? error.message : "Could not start vendor subscription.");
    } finally {
      setSubscriptionBusy(false);
    }
  };
  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveProfile.mutate({
      businessName: businessName.trim() || undefined,
      businessSlug: slug.trim() || undefined,
      businessBio: bio.trim() || null,
      locationText: locationText.trim() || null,
      mpesaTillNumber: tillNumber.trim() || null,
      mpesaPaybill: paybill.trim() || null,
      mpesaAccountName: accountName.trim() || null,
      mpesaPayoutPhone: payoutPhone.trim() || null,
      smtpHost: smtpHost.trim() || null,
      smtpPort: smtpPort.trim() ? Number(smtpPort) : null,
      smtpUsername: smtpUsername.trim() || null,
      ...(smtpPassword.trim() ? { smtpPassword: smtpPassword.trim() } : {}),
      smtpFromEmail: smtpFromEmail.trim() || null,
      smtpFromName: smtpFromName.trim() || null,
      smtpSecure,
      whatsappEnabled: waEnabled,
      whatsappGreeting: greeting || null,
      whatsappOfflineMessage: offlineMsg || null,
      whatsappAutoConfirm: autoConfirm,
      whatsappFaqJson: faqs.filter((faq) => faq.question.trim() || faq.answer.trim()),
      operatingHoursJson: hours.map(({ day, open, close, closed }) => ({ day, open, close, closed })),
    });
  };

  const tabs = [
    { key: "storefront", label: "Storefront"  },
    { key: "mpesa",      label: "M-Pesa"      },
    { key: "email",      label: "Email"       },
    { key: "domains",    label: "Domains"     },
    { key: "staff",      label: "Staff"       },
    { key: "whatsapp",   label: "WhatsApp"    },
    { key: "hours",      label: "Store Hours" },
    { key: "plan",       label: "Subscription" },
  ] as const;

  return (
    <div className="mx-auto max-w-4xl p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Vendor Settings</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Manage your storefront, M-Pesa payments, WhatsApp automation, and store hours.
        </p>
      </div>

      {profileQuery.isLoading && <p className="text-sm text-gray-500">Loading vendor settings…</p>}
      {profileQuery.isError && <p role="alert" className="text-sm text-red-600">Could not load vendor settings.</p>}
      {saveProfile.isSuccess && <p role="status" className="p-3 rounded-lg border border-green-200 bg-green-50 text-sm text-green-800">Settings saved successfully.</p>}
      {saveProfile.isError && <p role="alert" className="p-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">{saveProfile.error.message}</p>}

      {/* Tab Navigation */}
      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-700">
        {tabs.filter((tab) => tab.key !== "domains" || domainsQuery.data !== undefined).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg transition ${
              activeTab === tab.key
                ? "bg-white dark:bg-gray-800 border border-b-white dark:border-gray-700 dark:border-b-gray-800 text-gray-900 dark:text-white"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSave}>
        {/* ── STOREFRONT TAB ─────────────────────────────── */}
        {activeTab === "storefront" && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Storefront Profile</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Business Name</label>
                <input
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="BarberHub Nairobi"
                  className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  URL Slug
                </label>
                <div className="mt-1 flex rounded-md shadow-sm">
                  <span className="inline-flex items-center rounded-l-md border border-r-0 border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 px-3 text-gray-500 text-sm">
                    /vendor/
                  </span>
                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                    placeholder="barberhub-nairobi"
                    className="flex-1 rounded-r-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Bio / Description</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                placeholder="Professional barbershop offering executive cuts, beard trims, and facials..."
                className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Location (Address / Area)
              </label>
              <input
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="2nd Floor, Westlands Mall, Nairobi"
                className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
          </div>
        )}

        {/* ── M-PESA TAB ─────────────────────────────────── */}
        {activeTab === "mpesa" && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-6">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">M-Pesa Payment Settings</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Buy Goods / Till Number</label>
                <input
                  value={tillNumber}
                  onChange={(e) => setTillNumber(e.target.value)}
                  placeholder="e.g. 892341"
                  className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Paybill Number</label>
                <input
                  value={paybill}
                  onChange={(e) => setPaybill(e.target.value)}
                  placeholder="e.g. 522522"
                  className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Account Name</label>
                <input
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="Name shown to customer"
                  className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                  M-Pesa Payout Number
                </label>
                <input
                  value={payoutPhone}
                  onChange={(e) => setPayoutPhone(e.target.value)}
                  placeholder="07XXXXXXXX (receives payouts)"
                  className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
            </div>

            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
              Daraja STK Push is platform-managed. Tenant API credentials are not collected or stored in this vendor profile.
            </div>
          </div>
        )}

        {/* ── WHATSAPP TAB ───────────────────────────────── */}
        {activeTab === "whatsapp" && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">WhatsApp Automation</h2>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={waEnabled}
                  onChange={(e) => setWaEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Enabled</span>
              </label>
            </div>

            {/* MobiWave WA API connection — official platform API, no QR pairing */}
            <section className="rounded-lg border border-gray-200 dark:border-gray-600 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white">MobiWave WA API connection</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Connect your vendor account using your MobiWave WA API credentials. No QR pairing or unofficial WhatsApp session is used.</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${waConnection === "connected" ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-700"}`}>
                  {waConnection === "loading" ? "Checking…" : waConnection === "connected" ? "Connected" : "Not connected"}
                </span>
              </div>
              {waIntegrationError && <p role="alert" className="text-sm text-red-600">{waIntegrationError}</p>}
              {waWebhookPath && <div className="rounded-md border border-green-200 bg-green-50 p-3 space-y-2">
                <p className="text-sm font-medium text-green-900">Connection created. Copy this webhook path now; it is only shown once.</p>
                <code className="block break-all text-xs text-green-950">{waWebhookPath}</code>
                <button type="button" onClick={() => navigator.clipboard.writeText(new URL(waWebhookPath, window.location.origin).toString())} className="rounded-md border border-green-300 px-3 py-1.5 text-xs font-medium text-green-900">Copy full webhook URL</button>
                <p className="text-xs text-green-800">Paste the full URL into your MobiWave WA webhook configuration and subscribe to inbound message events.</p>
              </div>}
              {waConnection !== "connected" && <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">MobiWave WA API key</label>
                  <input type="password" autoComplete="off" value={waApiKey} onChange={(e) => setWaApiKey(e.target.value)} placeholder="Paste your vendor API key" className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Webhook signing secret</label>
                  <input type="password" autoComplete="off" value={waWebhookSecret} onChange={(e) => setWaWebhookSecret(e.target.value)} placeholder="Paste the signing secret configured in MobiWave WA" className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
                </div>
                <div><button type="button" disabled={waIntegrationBusy || waApiKey.length < 16 || waWebhookSecret.length < 16} onClick={connectMobiWave} className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50">{waIntegrationBusy ? "Connecting…" : "Connect MobiWave WA"}</button></div>
              </div>}
              {waConnection === "connected" && <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-gray-500 dark:text-gray-400">Credentials are encrypted at rest and are never returned to this page.</p>
                <button type="button" disabled={waIntegrationBusy} onClick={disconnectMobiWave} className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">{waIntegrationBusy ? "Please wait…" : "Disconnect and revoke webhook"}</button>
              </div>}
            </section>

            {/* Greeting */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Welcome Greeting Message</label>
              <textarea
                value={greeting}
                onChange={(e) => setGreeting(e.target.value)}
                rows={4}
                className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>

            {/* Offline Message */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Offline / Away Message</label>
              <textarea
                value={offlineMsg}
                onChange={(e) => setOfflineMsg(e.target.value)}
                rows={2}
                className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>

            {/* Auto-Confirm */}
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoConfirm}
                onChange={(e) => setAutoConfirm(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-700 dark:text-gray-300">
                Auto-confirm booking once deposit is received via M-Pesa
              </span>
            </label>

            {/* FAQ Builder */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Automated FAQ Answers
                </label>
                <button
                  type="button"
                  onClick={() => setFaqs([...faqs, { question: "", answer: "" }])}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                >
                  + Add FAQ
                </button>
              </div>
              <div className="space-y-3">
                {faqs.map((faq, i) => (
                  <div key={i} className="grid grid-cols-1 md:grid-cols-2 gap-2 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                    <input
                      value={faq.question}
                      onChange={(e) => {
                        const updated = [...faqs];
                        updated[i] = { ...faq, question: e.target.value };
                        setFaqs(updated);
                      }}
                      placeholder="Q: Where are you located?"
                      className="rounded border border-gray-300 dark:border-gray-600 px-2 py-1.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    />
                    <input
                      value={faq.answer}
                      onChange={(e) => {
                        const updated = [...faqs];
                        updated[i] = { ...faq, answer: e.target.value };
                        setFaqs(updated);
                      }}
                      placeholder="A: 2nd Floor, Westlands Mall, Nairobi"
                      className="rounded border border-gray-300 dark:border-gray-600 px-2 py-1.5 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* CUSTOM DOMAINS TAB */}
        {activeTab === "domains" && domainsQuery.data !== undefined && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Custom booking domains</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Connect a domain you control to your organisation booking pages. Domain ownership is verified with DNS before the hostname is attached to Kalo.</p>
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">To replace a domain, register and verify the new hostname, make it primary, then remove the old hostname.</p>
            </div>
            <form onSubmit={(event) => { event.preventDefault(); registerDomain.mutate({ domain: domainInput.trim() }); }} className="flex flex-wrap gap-2">
              <input value={domainInput} onChange={(event) => setDomainInput(event.target.value.toLowerCase())} placeholder="bookings.example.co.ke" className="min-w-0 flex-1 rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
              <button type="submit" disabled={registerDomain.isPending || !domainInput.trim()} className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black">{registerDomain.isPending ? "Registering…" : "Register domain"}</button>
            </form>
            {registerDomain.isError && <p role="alert" className="text-sm text-red-600">{registerDomain.error.message}</p>}
            {domainVerification && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-2 text-sm text-blue-950">
                <p className="font-semibold">Add this DNS TXT record to prove ownership</p>
                <p>Type: TXT</p>
                <p>Name / Host: <code>{domainVerification.name}</code></p>
                <p>Value: <code className="break-all">{domainVerification.value}</code></p>
                <p>Routing record: <strong>{domainVerification.dnsType}</strong> <code className="break-all">{domainVerification.dnsValue}</code></p>
                <p>Configure the routing record before verifying. Use the A record for an apex/root domain, or the CNAME record for a subdomain. Kalo checks that DNS is pointing to Vercel before activating the domain.</p>
                <button type="button" onClick={() => verifyDomain.mutate({ domain: domainVerification.domain })} disabled={verifyDomain.isPending} className="rounded-md bg-blue-700 px-3 py-2 text-white disabled:opacity-50">{verifyDomain.isPending ? "Verifying…" : "Verify and connect domain"}</button>
              </div>
            )}
            {verifyDomain.isError && <p role="alert" className="text-sm text-red-600">{verifyDomain.error.message}</p>}
            {domainsQuery.isError && <p role="alert" className="text-sm text-red-600">{domainsQuery.error.message}</p>}
            {domainsQuery.isLoading ? <p className="text-sm text-gray-500">Loading domains…</p> : (
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {domainsQuery.data?.map((domain) => (
                  <div key={domain.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">{domain.domain} {domain.isPrimary ? "(Primary)" : ""}</p>
                      <p className="text-xs text-gray-500">Status: {domain.status}{domain.lastError ? " — " + domain.lastError : ""}</p>
                    </div>
                    <div className="flex gap-2">
                      {domain.status === "ACTIVE" && !domain.isPrimary && <button type="button" onClick={() => setPrimaryDomain.mutate({ domain: domain.domain })} className="rounded border border-gray-300 px-3 py-1.5 text-xs dark:border-gray-600">Make primary</button>}
                      <button type="button" onClick={() => removeDomain.mutate({ domain: domain.domain })} disabled={removeDomain.isPending} className="rounded border border-red-300 px-3 py-1.5 text-xs text-red-700 disabled:opacity-50">Remove</button>
                    </div>
                  </div>
                ))}
                {!domainsQuery.data?.length && <p className="py-3 text-sm text-gray-500">No custom domains registered.</p>}
              </div>
            )}
          </div>
        )}

        {/* STAFF TAB */}
        {activeTab === "staff" && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-5">
            <div><h2 className="text-lg font-semibold text-gray-900 dark:text-white">Staff and access</h2><p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Invite staff to this organisation. Invitations expire after seven days and can only be accepted by the invited email account.</p></div>
            <form className="grid gap-3 sm:grid-cols-[1fr_150px_auto]" onSubmit={(event) => { event.preventDefault(); inviteStaff.mutate({ email: staffEmail.trim(), role: staffRole }); }}>
              <input type="email" required value={staffEmail} onChange={(event) => setStaffEmail(event.target.value)} placeholder="staff@example.com" className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white" />
              <select value={staffRole} onChange={(event) => setStaffRole(event.target.value as "ADMIN" | "MEMBER")} className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-700 dark:text-white"><option value="MEMBER">Member</option><option value="ADMIN">Administrator</option></select>
              <button type="submit" disabled={inviteStaff.isPending || !staffEmail.trim()} className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-black">{inviteStaff.isPending ? "Sending…" : "Send invitation"}</button>
            </form>
            {inviteStaff.isError && <p role="alert" className="text-sm text-red-600">{inviteStaff.error.message}</p>}
            {staffQuery.isError && <p role="alert" className="text-sm text-red-600">{staffQuery.error.message}</p>}
            <div><h3 className="font-medium text-gray-900 dark:text-white">Workspace members</h3>{staffQuery.isLoading ? <p className="py-2 text-sm text-gray-500">Loading members…</p> : <div className="divide-y divide-gray-200 dark:divide-gray-700">{staffQuery.data?.members.map((member) => <div key={member.id} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium text-gray-900 dark:text-white">{member.user.name || member.user.email}</p><p className="text-xs text-gray-500">{member.user.email}</p></div><span className="text-xs text-gray-500">{member.role} · {member.accepted ? "Active" : "Invited"}</span></div>)}</div>}</div>
            <div><h3 className="font-medium text-gray-900 dark:text-white">Pending invitations</h3>{staffQuery.data?.invitations.length ? staffQuery.data.invitations.map((invite) => <div key={invite.id} className="flex items-center justify-between py-2 text-sm"><span>{invite.email} · {invite.role}</span><span className="text-xs text-gray-500">Expires {new Date(invite.expires).toLocaleDateString()}</span></div>) : <p className="py-2 text-sm text-gray-500">No pending invitations.</p>}</div>
          </div>
        )}

        {/* EMAIL DELIVERY TAB */}
        {activeTab === "email" && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Business email delivery (SMTP)</h2>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Configure the mailbox used for your business booking notifications. Credentials are encrypted and never returned to this page.</p>
              <p className="mt-2 text-xs text-gray-500">Password status: {profileQuery.data?.hasSmtpPassword ? "Saved securely" : "Not configured"}</p>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">SMTP host<input value={smtpHost} onChange={(e) => setSmtpHost(e.target.value)} placeholder="smtp.example.com" className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Port<input type="number" min={1} max={65535} value={smtpPort} onChange={(e) => setSmtpPort(e.target.value)} className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">SMTP username<input value={smtpUsername} onChange={(e) => setSmtpUsername(e.target.value)} autoComplete="off" className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">SMTP password<input type="password" value={smtpPassword} onChange={(e) => setSmtpPassword(e.target.value)} autoComplete="new-password" placeholder={profileQuery.data?.hasSmtpPassword ? "Saved — leave blank to keep current" : "Enter SMTP password"} className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">From email<input type="email" value={smtpFromEmail} onChange={(e) => setSmtpFromEmail(e.target.value)} placeholder="bookings@business.co.ke" className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">From name<input value={smtpFromName} onChange={(e) => setSmtpFromName(e.target.value)} placeholder={businessName || "Business name"} className="mt-1 w-full rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" /></label>
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"><input type="checkbox" checked={smtpSecure} onChange={(e) => setSmtpSecure(e.target.checked)} /> Use implicit TLS (typically port 465)</label>
            {testSmtp.isSuccess && <p role="status" className="text-sm text-green-700">Test email delivered to {testSmtp.data.recipient}.</p>}
            {testSmtp.isError && <p role="alert" className="text-sm text-red-600">{testSmtp.error.message}</p>}
            <div className="flex justify-end">
              <button type="button" onClick={() => testSmtp.mutate()} disabled={testSmtp.isPending || profileQuery.isLoading} className="rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-800 disabled:opacity-50 dark:border-gray-600 dark:text-gray-100">{testSmtp.isPending ? "Testing SMTP…" : "Send test email to my account"}</button>
            </div>
          </div>
        )}

        {/* SUBSCRIPTION TAB */}
        {activeTab === "plan" && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Vendor subscription</h2>
              <p className="mt-1 text-sm text-gray-500">Choose a plan. Paid plans are billed monthly through a customer-authorized M-Pesa STK prompt.</p>
              <p className="mt-2 text-sm text-gray-700 dark:text-gray-300">Current plan: <strong>{profileQuery.data?.planSlug ?? "starter"}</strong></p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {([
                { slug: "starter", name: "Starter", price: "Free", services: "3 services" },
                { slug: "basic", name: "Basic", price: "KES 1,000 / month", services: "10 services + inventory" },
                { slug: "professional", name: "Professional", price: "KES 2,500 / month", services: "30 services + WhatsApp automation" },
                { slug: "business", name: "Business", price: "KES 5,000 / month", services: "Unlimited services + WhatsApp automation" },
              ] as const).map((plan) => (
                <button key={plan.slug} type="button" onClick={() => setPlanSlug(plan.slug)}
                  className={planSlug === plan.slug ? "rounded-lg border border-black dark:border-white p-4 text-left" : "rounded-lg border border-gray-200 dark:border-gray-700 p-4 text-left"}>
                  <span className="block font-semibold text-gray-900 dark:text-white">{plan.name}</span>
                  <span className="mt-1 block text-sm text-gray-700 dark:text-gray-300">{plan.price}</span>
                  <span className="mt-1 block text-xs text-gray-500">{plan.services}</span>
                </button>
              ))}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">M-Pesa phone number for subscription</label>
              <input value={subscriptionPhone} onChange={(e) => setSubscriptionPhone(e.target.value)} placeholder="07XXXXXXXX" className="mt-1 w-full max-w-sm rounded-md border border-gray-300 dark:border-gray-600 px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white" />
            </div>
            {subscriptionError && <p role="alert" className="text-sm text-red-600">{subscriptionError}</p>}
            {subscriptionMessage && <p role="status" className="text-sm text-green-700">{subscriptionMessage}</p>}
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" disabled={subscriptionBusy || (planSlug !== "starter" && !subscriptionPhone.trim())} onClick={handlePlanChange} className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-black">
                {subscriptionBusy ? "Processing…" : planSlug === "starter" ? "Activate Starter" : "Continue to M-Pesa"}
              </button>
              <span className="text-xs text-gray-500">No charge is made until you approve the STK prompt. Renewal prompts require your PIN.</span>
            </div>
          </div>
        )}

        {/* STORE HOURS TAB */}
        {activeTab === "hours" && (
          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow p-6 space-y-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Operating Hours (EAT)</h2>
            <p className="text-xs text-gray-500">All times are in East Africa Time (Africa/Nairobi, UTC+3).</p>

            <div className="space-y-3">
              {hours.map((day, i) => (
                <div key={day.day} className="flex items-center gap-4">
                  <div className="w-28 text-sm font-medium text-gray-700 dark:text-gray-300">{day.label}</div>
                  <label className="flex items-center gap-1 text-xs text-gray-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!day.closed}
                      onChange={(e) => {
                        const updated = [...hours];
                        updated[i] = { ...day, closed: !e.target.checked };
                        setHours(updated);
                      }}
                      className="h-3.5 w-3.5 rounded border-gray-300"
                    />
                    Open
                  </label>
                  {!day.closed && (
                    <>
                      <input
                        type="time"
                        value={day.open}
                        onChange={(e) => {
                          const updated = [...hours];
                          updated[i] = { ...day, open: e.target.value };
                          setHours(updated);
                        }}
                        className="rounded border border-gray-300 dark:border-gray-600 px-2 py-1 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      />
                      <span className="text-gray-400 text-sm">to</span>
                      <input
                        type="time"
                        value={day.close}
                        onChange={(e) => {
                          const updated = [...hours];
                          updated[i] = { ...day, close: e.target.value };
                          setHours(updated);
                        }}
                        className="rounded border border-gray-300 dark:border-gray-600 px-2 py-1 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      />
                    </>
                  )}
                  {day.closed && (
                    <span className="text-xs text-gray-400 italic">Closed</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end pt-4">
          <button
            type="submit"
            disabled={profileQuery.isLoading || profileQuery.isError || saveProfile.isPending}
            className="px-6 py-2 bg-black dark:bg-white text-white dark:text-black font-semibold rounded-lg text-sm hover:opacity-90 transition disabled:opacity-50"
          >
            {saveProfile.isPending ? "Saving…" : "Save Vendor Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
