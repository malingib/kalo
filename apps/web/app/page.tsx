import Link from "next/link";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { checkOnboardingRedirect } from "@kalo/features/auth/lib/onboardingUtils";
import { getServerSession } from "@kalo/features/auth/lib/getServerSession";
import { buildLegacyRequest } from "@lib/buildLegacyCtx";

export const metadata = {
  title: "Kalo — Booking and scheduling for service businesses",
  description:
    "Publish services and availability, let customers book online, coordinate your team and manage appointments from one organised Kalo workspace.",
  openGraph: {
    title: "Kalo — Make every booking easier to manage",
    description:
      "Online booking, service schedules, team availability and appointment management in one workspace.",
    type: "website",
  },
};

function Brand() {
  return (
    <Link href="/" aria-label="Kalo home" className="inline-flex items-center gap-2.5">
      <img src="/api/logo" alt="Kalo" className="h-9 w-auto" />
    </Link>
  );
}

function Arrow() {
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 10h12m-5-5 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CalendarPreview() {
  const days = [
    { day: "MON", date: "14" },
    { day: "TUE", date: "15" },
    { day: "WED", date: "16", active: true },
    { day: "THU", date: "17" },
    { day: "FRI", date: "18" },
  ];
  const appointments = [
    { time: "09:00", title: "Initial consultation", person: "Grace M.", tone: "bg-brand/10 text-brand" },
    { time: "10:30", title: "Follow-up session", person: "David K.", tone: "bg-subtle text-emphasis" },
    { time: "12:00", title: "Service appointment", person: "New booking", tone: "bg-subtle text-emphasis" },
  ];

  return (
    <div className="relative mx-auto w-full max-w-[570px]">
      <div aria-hidden="true" className="absolute -inset-5 -z-10 rounded-[2rem] bg-brand/10 blur-2xl" />
      <div className="overflow-hidden rounded-2xl border border-default bg-default shadow-xl">
        <div className="flex items-center justify-between border-b border-default px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
                <path d="M7.5 3.5v3M16.5 3.5v3M3.5 9.5h17M8 13h2m4 0h2M8 16.5h2" strokeLinecap="round" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-semibold text-emphasis">Your booking calendar</p>
              <p className="text-xs text-subtle">A clearer view of the working week</p>
            </div>
          </div>
          <span className="rounded-full border border-default px-3 py-1 text-[11px] font-medium text-subtle">Workspace preview</span>
        </div>
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-emphasis">Weekly schedule</p>
              <p className="mt-1 text-xs text-subtle">Appointments and team availability</p>
            </div>
            <span className="rounded-lg border border-default px-3 py-2 text-xs font-semibold text-emphasis">This week</span>
          </div>
          <div className="mt-5 grid grid-cols-5 gap-2">
            {days.map((day) => (
              <div key={day.day} className={"rounded-xl border px-1 py-3 text-center " + (day.active ? "border-brand bg-brand text-white" : "border-default bg-subtle/40")}>
                <span className={"block text-[10px] font-medium " + (day.active ? "text-white/80" : "text-subtle")}>{day.day}</span>
                <span className={"mt-1 block text-lg font-semibold " + (day.active ? "text-white" : "text-emphasis")}>{day.date}</span>
              </div>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-subtle">Wednesday · 16</p>
            <span className="text-xs text-subtle">3 appointments</span>
          </div>
          <div className="mt-3 space-y-2">
            {appointments.map((appointment) => (
              <div key={appointment.time} className="flex items-center gap-3 rounded-xl border border-default p-3">
                <span className="w-12 shrink-0 text-xs font-semibold text-subtle">{appointment.time}</span>
                <span className="h-9 w-1 rounded-full bg-brand/70" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-emphasis">{appointment.title}</span>
                  <span className="mt-0.5 block text-[11px] text-subtle">{appointment.person}</span>
                </span>
                <span className={"rounded-full px-2.5 py-1 text-[10px] font-semibold " + appointment.tone}>Booked</span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-default pt-4">
            <span className="text-xs text-subtle">Availability and bookings in one place</span>
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-emphasis">Powered by Kalo <span className="h-1.5 w-1.5 rounded-full bg-brand" /></span>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-5 -left-3 hidden items-center gap-3 rounded-xl border border-default bg-default px-4 py-3 shadow-lg sm:flex">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-subtle text-emphasis">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 12.5 9.2 17 19 7" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <span>
          <span className="block text-xs font-semibold text-emphasis">One place to manage the day</span>
          <span className="mt-0.5 block text-[11px] text-subtle">Services · People · Appointments</span>
        </span>
      </div>
    </div>
  );
}

function LandingPage() {
  return (
    <main className="min-h-screen bg-default text-default">
      <header className="sticky top-0 z-40 border-b border-default bg-default/95 backdrop-blur">
        <div className="mx-auto flex h-[76px] max-w-[80rem] items-center justify-between gap-6 px-5 lg:px-8">
          <Brand />
          <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
            <Link href="/platform" className="text-sm font-medium text-subtle hover:text-emphasis">Platform</Link>
            <Link href="/solutions" className="text-sm font-medium text-subtle hover:text-emphasis">Solutions</Link>
            <Link href="/how-it-works" className="text-sm font-medium text-subtle hover:text-emphasis">How it works</Link>
            <Link href="/about" className="text-sm font-medium text-subtle hover:text-emphasis">About</Link>
            <Link href="/contact" className="text-sm font-medium text-subtle hover:text-emphasis">Contact</Link>
          </nav>
          <div className="hidden items-center gap-3 lg:flex">
            <Link href="/auth/login" className="rounded-full px-4 py-2.5 text-sm font-semibold text-emphasis hover:bg-subtle">Log in</Link>
            <Link href="/signup" className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">Create workspace</Link>
          </div>
          <details className="relative lg:hidden">
            <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg border border-default text-emphasis" aria-label="Open navigation"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round"/></svg></summary>
            <nav className="absolute right-0 top-12 flex w-64 flex-col gap-1 rounded-xl border border-default bg-default p-2 shadow-xl" aria-label="Mobile navigation">
              <Link href="/platform" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">Platform</Link>
              <Link href="/solutions" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">Solutions</Link>
              <Link href="/how-it-works" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">How it works</Link>
              <Link href="/about" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">About</Link>
              <Link href="/contact" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">Contact</Link>
              <Link href="/auth/login" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">Log in</Link>
              <Link href="/signup" className="rounded-lg bg-brand px-3 py-2.5 text-sm font-semibold text-white">Create workspace</Link>
            </nav>
          </details>
        </div>
      </header>
      <section className="relative overflow-hidden bg-subtle">
        <div className="mx-auto grid max-w-[80rem] items-center gap-12 px-5 py-16 lg:grid-cols-[1fr_1fr] lg:px-8 lg:py-24">
          <div>
            <p className="inline-flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.14em] text-brand"><span className="h-px w-8 bg-brand"/> Booking and scheduling for service businesses</p>
            <h1 className="mt-7 max-w-2xl text-[clamp(2.8rem,5.2vw,4.7rem)] font-semibold leading-[1.02] tracking-[-0.055em] text-emphasis">Make it easier for customers to <span className="text-brand">book your time.</span></h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-subtle sm:text-lg">Kalo brings your services, availability, team schedules and customer appointments into one organised workspace. Give customers a straightforward way to book while your team keeps control of the day.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white">Create your workspace <Arrow/></Link>
              <Link href="/platform" className="inline-flex h-12 items-center rounded-full border border-default bg-default px-6 text-sm font-semibold text-emphasis">Explore the platform</Link>
            </div>
            <div className="mt-11 flex flex-wrap gap-x-8 gap-y-4 border-t border-default pt-6 text-xs text-subtle"><span>Public booking pages</span><span>Team scheduling</span><span>Appointment management</span></div>
          </div>
          <div className="relative mx-auto w-full max-w-[570px]">
            <div aria-hidden="true" className="absolute -inset-5 -z-10 rounded-[2rem] bg-brand/10 blur-2xl"/>
            <div className="flex min-h-[340px] items-center justify-center overflow-hidden rounded-2xl border border-default bg-white p-5 shadow-xl sm:min-h-[440px]">
              <img src="https://mobiwave.co.ke/martex-hero-nobg.webp" alt="MobiWave platform illustration" className="max-h-[420px] w-full object-contain" fetchPriority="high"/>
            </div>
            <div className="absolute -bottom-5 -left-3 hidden items-center gap-3 rounded-xl border border-default bg-default px-4 py-3 shadow-lg sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-subtle text-emphasis">✓</span>
              <span><span className="block text-xs font-semibold text-emphasis">One place to manage the day</span><span className="mt-0.5 block text-[11px] text-subtle">Services · People · Appointments</span></span>
            </div>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[80rem] px-5 py-16 lg:px-8 lg:py-20">
        <div className="grid gap-8 border-b border-default pb-10 lg:grid-cols-[.9fr_1.1fr] lg:items-end">
          <div><p className="text-[11px] font-semibold uppercase tracking-[.14em] text-brand">The Kalo platform</p><h2 className="mt-4 max-w-xl text-[clamp(2rem,3.8vw,3.2rem)] font-semibold leading-[1.06] tracking-[-.045em] text-emphasis">The full booking journey, not just a calendar.</h2></div>
          <p className="max-w-2xl text-[15px] leading-8 text-subtle">Customers need to find the right service and a suitable time. Your team needs to know what is booked, who is responsible and what needs follow-up. Kalo connects these parts of appointment operations in one place.</p>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {[["Customer booking","Publish a booking page with services and available times."],["Team scheduling","Coordinate working hours, assigned schedules and shared availability."],["Appointment operations","Review upcoming bookings and manage changes with the right context."]].map(([title,body])=><article key={title} className="border-t border-default pt-5"><h3 className="font-semibold text-emphasis">{title}</h3><p className="mt-2 text-sm leading-7 text-subtle">{body}</p></article>)}
        </div>
        <div className="mt-10"><Link href="/platform" className="inline-flex items-center gap-2 text-sm font-semibold text-brand">Explore all platform capabilities <Arrow/></Link></div>
      </section>
      <section className="bg-[#0c243c] py-16 text-white sm:py-20"><div className="mx-auto flex max-w-[80rem] flex-col gap-8 px-5 lg:flex-row lg:items-center lg:justify-between lg:px-8"><div><p className="text-[11px] font-semibold uppercase tracking-[.14em] text-white/65">Start with a clearer schedule</p><h2 className="mt-3 max-w-2xl text-[clamp(2rem,3.4vw,3rem)] font-semibold leading-tight tracking-[-.04em]">Give your customers an easier way to book.</h2><p className="mt-3 max-w-xl text-sm leading-7 text-white/75">Create your Kalo workspace or talk to the team about your booking workflow.</p></div><div className="flex flex-wrap gap-3"><Link href="/signup" className="inline-flex h-12 items-center rounded-full bg-white px-6 text-sm font-semibold text-[#0c243c]">Create workspace</Link><Link href="/contact" className="inline-flex h-12 items-center rounded-full border border-white/35 px-6 text-sm font-semibold text-white">Contact us</Link></div></div></section>
      <footer className="border-t border-default bg-default"><div className="mx-auto flex max-w-[80rem] flex-col gap-5 px-5 py-9 sm:flex-row sm:items-center sm:justify-between lg:px-8"><div><Brand/><p className="mt-3 max-w-md text-xs leading-6 text-subtle">Booking and scheduling software for appointment-driven businesses, by MobiWave Innovations Ltd.</p></div><div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-subtle"><Link href="/platform">Platform</Link><Link href="/solutions">Solutions</Link><Link href="/how-it-works">How it works</Link><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/auth/login">Log in</Link></div></div><div className="border-t border-default"><p className="mx-auto max-w-[80rem] px-5 py-5 text-xs text-subtle lg:px-8">© {new Date().getFullYear()} Kalo. All rights reserved.</p></div></footer>
    </main>
  );
}

const RedirectPage = async () => {
  const session = await getServerSession({ req: buildLegacyRequest(await headers(), await cookies()) });

  if (session?.user?.id) {
    const organizationId = session.user.profile?.organizationId ?? null;
    const onboardingPath = await checkOnboardingRedirect(session.user.id, {
      checkEmailVerification: true,
      organizationId,
    });
    if (onboardingPath) {
      redirect(onboardingPath);
    }
    redirect("/event-types");
  }

  return <LandingPage />;
};

export default RedirectPage;
