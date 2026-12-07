"use client";

import { useState, type FormEvent } from "react";

export function ContactForm() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setStatus("sending");
    setError("");
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch("https://wap.mobiwave.co.ke/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...data, source: "Kalo website" }),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) throw new Error(result.error || "Your message could not be sent. Please try again.");
      setStatus("sent");
      form.reset();
    } catch (cause) {
      setStatus("error");
      setError(cause instanceof Error ? cause.message : "Please try again or email info@mobiwave.co.ke.");
    }
  }

  return <form onSubmit={submit} className="border border-default bg-default p-6 sm:p-8">
    <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[10000px] h-px w-px"/>
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="text-sm font-medium text-emphasis">Full name<input required name="name" maxLength={200} autoComplete="name" className="mt-2 block h-11 w-full rounded-lg border border-default bg-default px-3 text-sm outline-none focus:border-brand" placeholder="Your name"/></label>
      <label className="text-sm font-medium text-emphasis">Email address<input required type="email" name="email" maxLength={254} autoComplete="email" className="mt-2 block h-11 w-full rounded-lg border border-default bg-default px-3 text-sm outline-none focus:border-brand" placeholder="you@company.com"/></label>
      <label className="text-sm font-medium text-emphasis">Phone number<input name="phone" maxLength={40} autoComplete="tel" className="mt-2 block h-11 w-full rounded-lg border border-default bg-default px-3 text-sm outline-none focus:border-brand" placeholder="+254..."/></label>
      <label className="text-sm font-medium text-emphasis">Business / organisation<input name="company" maxLength={200} autoComplete="organization" className="mt-2 block h-11 w-full rounded-lg border border-default bg-default px-3 text-sm outline-none focus:border-brand" placeholder="Business name"/></label>
    </div>
    <label className="mt-5 block text-sm font-medium text-emphasis">What would you like to discuss?<select required name="subject" className="mt-2 block h-11 w-full rounded-lg border border-default bg-default px-3 text-sm"><option value="">Select an enquiry</option><option>Product information</option><option>Subscription and pricing</option><option>Onboarding</option><option>Calendar and team scheduling</option><option>Payments and deposits</option><option>Technical support</option><option>Other</option></select></label>
    <label className="mt-5 block text-sm font-medium text-emphasis">Message<textarea required name="message" minLength={8} maxLength={10000} rows={6} className="mt-2 block w-full rounded-lg border border-default bg-default p-3 text-sm outline-none focus:border-brand" placeholder="Tell us about your booking workflow..."/></label>
    {status === "error" && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
    {status === "sent" && <p role="status" className="mt-4 text-sm text-emerald-700">Your message has been sent. The MobiWave team will be in touch.</p>}
    <button disabled={status === "sending"} className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-brand px-7 text-sm font-semibold text-white disabled:opacity-60">{status === "sending" ? "Sending…" : "Send message"} <span aria-hidden="true">→</span></button>
    <p className="mt-4 text-xs leading-5 text-subtle">Your enquiry is sent securely to the MobiWave team. We use your details only to respond to this request.</p>
  </form>;
}
