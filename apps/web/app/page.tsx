import Link from "next/link";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { checkOnboardingRedirect } from "@kalo/features/auth/lib/onboardingUtils";
import { getServerSession } from "@kalo/features/auth/lib/getServerSession";
import { Logo } from "@kalo/ui/components/logo/Logo";
import { buildLegacyRequest } from "@lib/buildLegacyCtx";

export const metadata = {
  title: "Kalo — Simple scheduling for teams",
  description:
    "Manage team schedules, appointments and customer bookings in one place. Kalo makes scheduling simpler for businesses across Kenya and East Africa.",
};

const features = [
  {
    number: "01",
    title: "Booking links that just work",
    description:
      "Give customers a simple way to see your availability and choose a time. Share your link anywhere—no calendar integration required to get started.",
  },
  {
    number: "02",
    title: "Your team, in sync",
    description:
      "Bring team members, schedules and appointment types into one workspace, so everyone knows what is booked and what is available.",
  },
  {
    number: "03",
    title: "A clearer view of every booking",
    description:
      "Keep upcoming appointments and customer details organised, with the context your team needs to prepare and follow up.",
  },
];

const steps = [
  {
    number: "1",
    title: "Set up your schedule",
    description: "Add your availability, services and the people customers can book with.",
  },
  {
    number: "2",
    title: "Share your booking link",
    description: "Add it to your website, social profiles, messages or send it directly to a customer.",
  },
  {
    number: "3",
    title: "Manage everything in Kalo",
    description: "See bookings and team availability together, and keep your day moving.",
  },
];

function Brand() {
  return (
    <Link href="/" aria-label="Kalo home" className="inline-flex items-center gap-2.5">
      <Logo src="/api/logo" />
    </Link>
  );
}

function CalendarPreview() {
  const days = [
    { day: "Mon", date: "14" },
    { day: "Tue", date: "15" },
    { day: "Wed", date: "16", active: true },
    { day: "Thu", date: "17" },
    { day: "Fri", date: "18" },
  ];
  const times = ["09:00", "10:30", "12:00", "14:00"];
  return (
    <div className="relative mx-auto w-full max-w-[540px]">
      <div aria-hidden="true" className="absolute -inset-5 -z-10 rounded-[2rem] bg-subtle/70 blur-2xl" />
      <div className="overflow-hidden rounded-2xl border border-default bg-default shadow-xl">
        <div className="flex items-center justify-between border-b border-default px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-brand">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
                <path d="M7.5 3.5v3M16.5 3.5v3M3.5 9.5h17M8 13h2m4 0h2M8 16.5h2" strokeLinecap="round" />
              </svg>
            </span>
            <div>
              <p className="text-sm font-semibold text-emphasis">Book an appointment</p>
              <p className="text-xs text-subtle">Choose a time that works for you</p>
            </div>
          </div>
          <span className="rounded-full border border-default px-2.5 py-1 text-[11px] font-medium text-subtle">Preview</span>
        </div>
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-emphasis">October 2026</p>
              <p className="mt-1 text-xs text-subtle">Available appointments</p>
            </div>
            <div className="flex gap-1.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md border border-default text-subtle">‹</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-md border border-default text-subtle">›</span>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-5 gap-2">
            {days.map((day) => (
              <div key={day.day} className={"rounded-xl border px-1 py-3 text-center " + (day.active ? "border-brand bg-brand text-brand" : "border-default bg-subtle/40")}>
                <span className={"block text-[11px] " + (day.active ? "text-brand" : "text-subtle")}>{day.day}</span>
                <span className={"mt-1 block text-base font-semibold " + (day.active ? "text-brand" : "text-emphasis")}>{day.date}</span>
              </div>
            ))}
          </div>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.12em] text-subtle">Wednesday, October 16</p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {times.map((time, index) => (
              <div key={time} className={"rounded-lg border px-2 py-3 text-center text-xs font-medium " + (index === 1 ? "border-brand bg-brand text-brand" : "border-default text-emphasis")}>{time}</div>
            ))}
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-default pt-4">
            <span className="text-xs text-subtle">A simple booking experience for your customers</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emphasis">
              Powered by Kalo
              <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            </span>
          </div>
        </div>
      </div>
      <div className="absolute -bottom-5 -left-3 hidden items-center gap-3 rounded-xl border border-default bg-default px-4 py-3 shadow-lg sm:flex">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-subtle text-emphasis">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M5 12.5 9.2 17 19 7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span>
          <span className="block text-xs font-semibold text-emphasis">Booking made simple</span>
          <span className="mt-0.5 block text-[11px] text-subtle">One link. Clear availability.</span>
        </span>
      </div>
    </div>
  );
}

function LandingPage() {
  return (
    <main className="min-h-screen bg-default text-default">
      <header className="sticky top-0 z-40 border-b border-default bg-default/95 backdrop-blur">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 lg:px-8">
          <Brand />
          <nav className="hidden items-center gap-8 md:flex" aria-label="Main navigation">
            <Link href="#features" className="text-sm font-medium text-subtle transition-colors hover:text-emphasis">Features</Link>
            <Link href="#how-it-works" className="text-sm font-medium text-subtle transition-colors hover:text-emphasis">How it works</Link>
            <Link href="#teams" className="text-sm font-medium text-subtle transition-colors hover:text-emphasis">For teams</Link>
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            <Link href="/auth/login" className="rounded-lg px-4 py-2.5 text-sm font-semibold text-emphasis transition-colors hover:bg-subtle">Log in</Link>
            <Link href="/signup" className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-brand-text shadow-sm transition hover:opacity-90">
              Get started
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </Link>
          </div>
          <details className="relative md:hidden">
            <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg border border-default text-emphasis" aria-label="Open navigation">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" /></svg>
            </summary>
            <nav className="absolute right-0 top-12 flex w-56 flex-col gap-1 rounded-xl border border-default bg-default p-2 shadow-xl" aria-label="Mobile navigation">
              <Link href="#features" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">Features</Link>
              <Link href="#how-it-works" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">How it works</Link>
              <Link href="#teams" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">For teams</Link>
              <Link href="/auth/login" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">Log in</Link>
              <Link href="/signup" className="rounded-lg bg-brand px-3 py-2.5 text-sm font-semibold text-brand-text">Get started</Link>
            </nav>
          </details>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-default">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-gradient-to-b from-subtle/60 to-transparent" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-16 lg:grid-cols-[1fr_1fr] lg:px-8 lg:pb-28 lg:pt-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-default bg-default px-3 py-1.5 text-xs font-semibold text-subtle shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" />
              Scheduling for modern teams
            </span>
            <h1 className="mt-7 max-w-2xl text-[clamp(2.6rem,5.2vw,4.6rem)] font-semibold leading-[1.04] tracking-[-0.055em] text-emphasis">
              Make time for the work that matters.
              <span className="mt-2 block text-subtle">Let Kalo handle the scheduling.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-subtle sm:text-lg">
              Bring team schedules, appointments and customer bookings together in one clear workspace. Give customers an easier way to book—and give your team more time to focus.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand px-6 text-sm font-semibold text-brand-text shadow-sm transition hover:opacity-90">
                Create your workspace
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </Link>
              <Link href="#how-it-works" className="inline-flex h-12 items-center justify-center rounded-lg border border-default bg-default px-6 text-sm font-semibold text-emphasis transition hover:bg-subtle">
                See how it works
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-7 gap-y-3 border-t border-default pt-6 text-xs text-subtle">
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand" />Start with a shareable booking link</span>
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand" />Built for individuals and teams</span>
            </div>
          </div>
          <CalendarPreview />
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-28">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-subtle">One workspace, less back and forth</p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-emphasis sm:text-4xl">Scheduling should move your business forward.</h2>
          <p className="mt-4 text-base leading-7 text-subtle">From the first booking link to a full team calendar, Kalo keeps the essentials connected and easy to manage.</p>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {features.map((feature) => (
            <article key={feature.number} className="rounded-xl border border-default bg-default p-6 transition-shadow hover:shadow-lg">
              <span className="text-xs font-semibold tracking-[0.14em] text-subtle">{feature.number}</span>
              <h3 className="mt-8 text-xl font-semibold tracking-tight text-emphasis">{feature.title}</h3>
              <p className="mt-3 text-sm leading-6 text-subtle">{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="border-y border-default bg-subtle/50">
        <div className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-subtle">A simple way to get started</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-emphasis sm:text-4xl">From setup to booked in three steps.</h2>
          </div>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {steps.map((step) => (
              <div key={step.number} className="relative border-t border-default pt-6">
                <span className="text-sm font-semibold text-subtle">{step.number.padStart(2, "0")}</span>
                <h3 className="mt-5 text-lg font-semibold text-emphasis">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-subtle">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="teams" className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 lg:grid-cols-[1fr_auto] lg:px-8 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-subtle">Made for the way teams work</p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-emphasis sm:text-4xl">Give everyone a clearer view of the day.</h2>
          <p className="mt-4 text-base leading-7 text-subtle">Coordinate availability, manage appointments and keep customer bookings organised—without relying on scattered calendars and messages.</p>
        </div>
        <div className="flex flex-wrap gap-3 lg:justify-end">
          <Link href="/signup" className="inline-flex h-12 items-center justify-center rounded-lg bg-brand px-6 text-sm font-semibold text-brand-text shadow-sm transition hover:opacity-90">Start with Kalo</Link>
          <Link href="/auth/login" className="inline-flex h-12 items-center justify-center rounded-lg border border-default bg-default px-6 text-sm font-semibold text-emphasis transition hover:bg-subtle">Log in</Link>
        </div>
      </section>

      <footer className="border-t border-default bg-default">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div>
            <Brand />
            <p className="mt-3 max-w-md text-xs leading-5 text-subtle">Simple scheduling and booking for businesses and teams.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-subtle">
            <Link href="#features" className="hover:text-emphasis">Features</Link>
            <Link href="#how-it-works" className="hover:text-emphasis">How it works</Link>
            <Link href="/auth/login" className="hover:text-emphasis">Log in</Link>
            <Link href="/signup" className="font-semibold text-emphasis hover:opacity-75">Get started</Link>
          </div>
        </div>
        <div className="border-t border-default">
          <p className="mx-auto max-w-7xl px-5 py-5 text-xs text-subtle lg:px-8">© {new Date().getFullYear()} Kalo. All rights reserved.</p>
        </div>
      </footer>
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
