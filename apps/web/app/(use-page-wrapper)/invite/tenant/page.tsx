"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { trpc } from "@kalo/trpc/react";

export default function AcceptTenantInvitationPage() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const { status } = useSession();
  const started = useRef(false);
  const accept = trpc.viewer.vendor.acceptTenantInvite.useMutation();
  useEffect(() => {
    if (status !== "authenticated" || !token || started.current) return;
    started.current = true;
    accept.mutate({ token });
  }, [status, token, accept]);
  const callback = encodeURIComponent(`/invite/tenant?token=${token}`);
  return (
    <main className="mx-auto max-w-lg space-y-4 p-8">
      <h1 className="text-2xl font-semibold">Organisation invitation</h1>
      {!token ? <p role="alert">This invitation link is invalid.</p> : null}
      {status === "loading" ? <p>Checking your sign-in…</p> : null}
      {status === "unauthenticated" && token ? <div className="space-y-3"><p>Sign in or create a Kalo account using the email address that received this invitation.</p><div className="flex gap-3"><Link className="rounded-md bg-black px-4 py-2 text-white" href={`/auth/login?callbackUrl=${callback}`}>Sign in</Link><Link className="rounded-md border px-4 py-2" href={`/signup?token=${token}&callbackUrl=${encodeURIComponent("/event-types")}`}>Create account</Link></div></div> : null}
      {accept.isPending ? <p>Accepting your invitation…</p> : null}
      {accept.isError ? <p role="alert" className="text-red-700">{accept.error.message}</p> : null}
      {accept.data?.success ? <div role="status" className="space-y-2"><p>You have joined {accept.data.team.name} as {accept.data.role.toLowerCase()}.</p><Link className="underline" href="/event-types">Continue to your workspace</Link></div> : null}
    </main>
  );
}
