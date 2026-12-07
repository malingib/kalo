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

const capabilities = [
  {
    number: "01",
    eyebrow: "Customer booking",
    title: "Give customers a clear way to book you.",
    description:
      "Publish a booking page that shows the services you offer and the times customers can actually choose. Share the link on your website, social profiles, email or directly in a message.",
    details: ["Public booking pages", "Service and appointment selection", "Live availability"],
  },
  {
    number: "02",
    eyebrow: "Availability",
    title: "Make availability easier to manage.",
    description:
      "Set working hours and appointment rules around the way your business operates. Keep schedules visible to the people responsible for delivering each service.",
    details: ["Working hours and availability", "Appointment types and durations", "Calendar connections"],
  },
  {
    number: "03",
    eyebrow: "Team coordination",
    title: "Keep the whole team working from the same schedule.",
    description:
      "Organise team members and their availability in one workspace. Make it easier to see who is responsible for an appointment and reduce avoidable clashes.",
    details: ["Team workspaces", "Assigned schedules", "Shared booking visibility"],
  },
  {
    number: "04",
    eyebrow: "Booking operations",
    title: "Stay on top of every appointment.",
    description:
      "Review upcoming bookings, keep customer and appointment details together, and handle changes without losing sight of the day's schedule.",
    details: ["Upcoming and past bookings", "Rescheduling and cancellations", "Customer and booking details"],
  },
  {
    number: "05",
    eyebrow: "Payments",
    title: "Bring booking and payment steps closer together.",
    description:
      "Support payment and deposit workflows where enabled for your workspace, with booking status and payment outcomes handled as part of the customer journey.",
    details: ["Deposit-aware booking flows", "Payment status visibility", "Booking and payment reconciliation"],
  },
  {
    number: "06",
    eyebrow: "Connected operations",
    title: "Fit scheduling into the tools you already use.",
    description:
      "Connect calendars and use platform integrations to reduce double entry. Kalo also provides developer-facing capabilities for businesses building their own booking workflows.",
    details: ["Calendar integrations", "Booking notifications", "Developer API and integrations"],
  },
];

const useCases = [
  {
    title: "Appointments and consultations",
    description:
      "Let clients choose a suitable time for consultations, professional services and scheduled sessions, without a long back-and-forth to confirm availability.",
    examples: "Consultants · Clinics · Professional services",
  },
  {
    title: "Personal and local services",
    description:
      "Publish service options and appointment durations so customers can understand what they are booking before choosing a time.",
    examples: "Salons · Barbers · Wellness · Repair services",
  },
  {
    title: "Teams with shared schedules",
    description:
      "Coordinate availability across people and services, and give the team a common view of the bookings that need attention.",
    examples: "Studios · Agencies · Service teams",
  },
];

const steps = [
  {
    number: "01",
    title: "Create your workspace",
    description:
      "Set up your business profile, add the people on your team and define the services or appointment types customers can book.",
  },
  {
    number: "02",
    title: "Set availability",
    description:
      "Configure working hours, appointment durations and the calendars that should inform your availability.",
  },
  {
    number: "03",
    title: "Publish your booking page",
    description:
      "Share one simple link. Customers can view the options you have made available and submit a booking request.",
  },
  {
    number: "04",
    title: "Manage the work",
    description:
      "Use your Kalo workspace to review bookings, coordinate the team and keep appointment changes in view.",
  },
];

const faqs = [
  {
    question: "What is Kalo?",
    answer:
      "Kalo is an online booking and scheduling platform for appointment-driven businesses. It brings public booking pages, service availability, team schedules and appointment management into one workspace.",
  },
  {
    question: "Do customers need an account to make a booking?",
    answer:
      "Customers use the public booking page to view the available options and submit their booking details. The booking flow is designed to make it straightforward for customers to book with your business.",
  },
  {
    question: "Can I manage more than one team member?",
    answer:
      "Yes. Kalo supports team workspaces and shared scheduling, so businesses can coordinate availability and bookings across the people delivering their services.",
  },
  {
    question: "Can I offer different services and appointment lengths?",
    answer:
      "Kalo supports configurable event types and appointment durations. You can organise the booking options customers see around the services your business provides.",
  },
  {
    question: "Can Kalo connect to calendars?",
    answer:
      "Kalo supports calendar connections so availability can be coordinated with connected calendars. The integrations available depend on the account configuration.",
  },
  {
    question: "Does Kalo support deposits and payments?",
    answer:
      "Kalo includes payment-related booking workflows, including deposit-aware flows where enabled. Payment methods and availability depend on the configured provider and workspace.",
  },
  {
    question: "Can I use Kalo for my own website?",
    answer:
      "Yes. You can share your public booking link from your website, social channels, email or messages. Kalo also provides developer capabilities for supported integrations.",
  },
  {
    question: "Who is Kalo designed for?",
    answer:
      "Kalo is designed for businesses and professionals that work by appointment, including service providers and teams that need customers to book time with them.",
  },
];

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
          <nav className="hidden items-center gap-7 lg:flex" aria-label="Main navigation">
            <Link href="#platform" className="text-sm font-medium text-subtle transition-colors hover:text-emphasis">Platform</Link>
            <Link href="#solutions" className="text-sm font-medium text-subtle transition-colors hover:text-emphasis">Solutions</Link>
            <Link href="#how-it-works" className="text-sm font-medium text-subtle transition-colors hover:text-emphasis">How it works</Link>
            <Link href="#faq" className="text-sm font-medium text-subtle transition-colors hover:text-emphasis">FAQ</Link>
          </nav>
          <div className="hidden items-center gap-3 lg:flex">
            <Link href="/auth/login" className="rounded-full px-4 py-2.5 text-sm font-semibold text-emphasis transition-colors hover:bg-subtle">Log in</Link>
            <Link href="/signup" className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90">
              Create workspace <Arrow />
            </Link>
          </div>
          <details className="relative lg:hidden">
            <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg border border-default text-emphasis" aria-label="Open navigation">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" /></svg>
            </summary>
            <nav className="absolute right-0 top-12 flex w-60 flex-col gap-1 rounded-xl border border-default bg-default p-2 shadow-xl" aria-label="Mobile navigation">
              <Link href="#platform" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">Platform</Link>
              <Link href="#solutions" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">Solutions</Link>
              <Link href="#how-it-works" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">How it works</Link>
              <Link href="#faq" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">FAQ</Link>
              <Link href="/auth/login" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">Log in</Link>
              <Link href="/signup" className="rounded-lg bg-brand px-3 py-2.5 text-sm font-semibold text-white">Create workspace</Link>
            </nav>
          </details>
        </div>
      </header>

      <section className="relative overflow-hidden bg-subtle">
        <div className="mx-auto grid max-w-[80rem] items-center gap-12 px-5 py-16 lg:grid-cols-[1fr_1fr] lg:px-8 lg:py-24">
          <div>
            <p className="inline-flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.14em] text-brand"><span className="h-px w-8 bg-brand" /> Booking and scheduling for service businesses</p>
            <h1 className="mt-7 max-w-2xl text-[clamp(2.8rem,5.2vw,4.7rem)] font-semibold leading-[1.02] tracking-[-0.055em] text-emphasis">
              Make it easier for customers to <span className="text-brand">book your time.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-subtle sm:text-lg">
              Kalo brings your services, availability, team schedules and customer appointments into one organised workspace. Give customers a straightforward way to book while your team keeps control of the day.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/signup" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:opacity-90">
                Create your workspace <Arrow />
              </Link>
              <Link href="#platform" className="inline-flex h-12 items-center justify-center rounded-full border border-default bg-default px-6 text-sm font-semibold text-emphasis transition hover:bg-subtle">
                Explore the platform
              </Link>
            </div>
            <div className="mt-11 flex flex-wrap gap-x-8 gap-y-4 border-t border-default pt-6 text-xs text-subtle">
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand" />Public booking pages</span>
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand" />Team scheduling</span>
              <span className="inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand" />Appointment management</span>
            </div>
          </div>
          <CalendarPreview />
        </div>
      </section>

      <section id="platform" className="bg-default py-20 lg:py-24">
        <div className="mx-auto max-w-[80rem] px-5 lg:px-8">
          <div className="grid gap-8 border-b border-default pb-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">The Kalo platform</p>
              <h2 className="mt-4 max-w-xl text-[clamp(2rem,3.8vw,3.2rem)] font-semibold leading-[1.06] tracking-[-0.045em] text-emphasis">The full booking journey, not just a calendar.</h2>
            </div>
            <p className="max-w-2xl text-[15px] leading-8 text-subtle">
              Customers need to find the right service and a suitable time. Your team needs to know what is booked, who is responsible and what needs follow-up. Kalo connects these parts of appointment operations in one place.
            </p>
          </div>
          <div className="mt-4 grid gap-x-12 sm:grid-cols-2">
            {capabilities.map((item) => (
              <article key={item.number} className="border-b border-default py-8">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-brand">{item.eyebrow}</span>
                  <span className="font-mono text-xs text-subtle">{item.number}</span>
                </div>
                <h3 className="mt-4 max-w-lg text-xl font-semibold tracking-tight text-emphasis">{item.title}</h3>
                <p className="mt-3 max-w-xl text-sm leading-7 text-subtle">{item.description}</p>
                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                  {item.details.map((detail) => <li key={detail} className="inline-flex items-center gap-2 text-xs font-medium text-emphasis"><span className="h-1.5 w-1.5 rounded-full bg-brand" />{detail}</li>)}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="solutions" className="bg-subtle py-20 lg:py-24">
        <div className="mx-auto max-w-[80rem] px-5 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">Who Kalo helps</p>
              <h2 className="mt-4 max-w-md text-[clamp(2rem,3.5vw,2.9rem)] font-semibold leading-[1.06] tracking-[-0.045em] text-emphasis">A better booking experience for service businesses.</h2>
              <p className="mt-4 max-w-md text-sm leading-7 text-subtle">Whether customers book a person, a service or a consultation, Kalo helps make the process clear from the first click to the appointment itself.</p>
            </div>
            <div className="grid gap-0 sm:grid-cols-2">
              {useCases.map((item, index) => (
                <article key={item.title} className={"border-t border-default py-6 " + (index === 2 ? "sm:col-span-2" : "sm:ml-6")}>
                  <span className="text-xs font-semibold text-brand">0{index + 1}</span>
                  <h3 className="mt-3 text-lg font-semibold text-emphasis">{item.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-subtle">{item.description}</p>
                  <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-subtle">{item.examples}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="bg-default py-20 lg:py-24">
        <div className="mx-auto max-w-[80rem] px-5 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">From setup to scheduled</p>
            <h2 className="mt-4 text-[clamp(2rem,3.6vw,3rem)] font-semibold leading-tight tracking-[-0.045em] text-emphasis">A clear path from your first setup to a managed schedule.</h2>
            <p className="mt-4 text-sm leading-7 text-subtle">Start with the essentials, then build out your booking workflow as your business grows.</p>
          </div>
          <div className="mt-14 grid gap-8 md:grid-cols-4">
            {steps.map((step) => (
              <article key={step.number} className="border-t border-default pt-6">
                <span className="font-mono text-xs font-semibold text-brand">{step.number}</span>
                <h3 className="mt-5 text-lg font-semibold text-emphasis">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-subtle">{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-subtle py-20 lg:py-24">
        <div className="mx-auto grid max-w-[80rem] items-center gap-10 px-5 lg:grid-cols-[0.85fr_1.15fr] lg:px-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">Connected operations</p>
            <h2 className="mt-4 max-w-md text-[clamp(2rem,3.5vw,2.9rem)] font-semibold leading-[1.06] tracking-[-0.045em] text-emphasis">More than a link. A workspace for the people behind every appointment.</h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-subtle">Kalo helps business owners and their teams manage the operational side of bookings: services, schedules, customers, changes and the hand-offs that happen around an appointment.</p>
          </div>
          <div className="grid gap-0 sm:grid-cols-2">
            {[
              ["For owners", "Keep visibility over services, bookings and the overall schedule."],
              ["For team members", "Understand assigned appointments and the availability that matters to your work."],
              ["For customers", "See clear booking options and choose a time without unnecessary back-and-forth."],
              ["For connected systems", "Use calendar connections and developer capabilities to support your wider workflow."],
            ].map(([title, description], index) => (
              <div key={title} className="border-t border-default py-6 sm:px-5">
                <span className="font-mono text-xs text-brand">0{index + 1}</span>
                <h3 className="mt-3 text-base font-semibold text-emphasis">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-subtle">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="bg-default py-20 lg:py-24">
        <div className="mx-auto grid max-w-[80rem] gap-10 px-5 lg:grid-cols-[0.75fr_1.25fr] lg:px-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">Frequently asked questions</p>
            <h2 className="mt-4 max-w-sm text-[clamp(2rem,3.5vw,2.8rem)] font-semibold leading-[1.06] tracking-[-0.045em] text-emphasis">Know what to expect before you start.</h2>
            <p className="mt-4 max-w-sm text-sm leading-7 text-subtle">Need to discuss a specific booking workflow? Contact the MobiWave team for product and onboarding information.</p>
            <a href="mailto:info@mobiwave.co.ke" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">Talk to our team <Arrow /></a>
          </div>
          <div className="border-t border-default">
            {faqs.map((faq, index) => (
              <details key={faq.question} className="group border-b border-default" open={index === 0}>
                <summary className="flex cursor-pointer items-center justify-between gap-5 py-5 text-left text-sm font-semibold text-emphasis">
                  {faq.question}
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-default text-subtle transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="max-w-2xl pb-5 pr-8 text-sm leading-7 text-subtle">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#0c243c] py-16 text-white sm:py-20">
        <div className="mx-auto flex max-w-[80rem] flex-col gap-8 px-5 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/65">Start with a clearer schedule</p>
            <h2 className="mt-3 max-w-2xl text-[clamp(2rem,3.4vw,3rem)] font-semibold leading-tight tracking-[-0.04em] text-white">Give your customers an easier way to book.</h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-white/75">Create your Kalo workspace and bring your services, availability and appointments together.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/signup" className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#0c243c] transition hover:bg-white/90">Create workspace <Arrow /></Link>
            <Link href="/auth/login" className="inline-flex h-12 items-center rounded-full border border-white/35 px-6 text-sm font-semibold text-white transition hover:bg-white/10">Log in</Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-default bg-default">
        <div className="mx-auto flex max-w-[80rem] flex-col gap-6 px-5 py-9 sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <div>
            <Brand />
            <p className="mt-3 max-w-md text-xs leading-6 text-subtle">Booking and scheduling software for appointment-driven businesses, by MobiWave Innovations Ltd.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-subtle">
            <Link href="#platform" className="hover:text-emphasis">Platform</Link>
            <Link href="#solutions" className="hover:text-emphasis">Solutions</Link>
            <Link href="#faq" className="hover:text-emphasis">FAQ</Link>
            <Link href="/auth/login" className="hover:text-emphasis">Log in</Link>
            <Link href="/signup" className="font-semibold text-emphasis hover:opacity-75">Get started</Link>
          </div>
        </div>
        <div className="border-t border-default">
          <p className="mx-auto max-w-[80rem] px-5 py-5 text-xs text-subtle lg:px-8">© {new Date().getFullYear()} Kalo. All rights reserved.</p>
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
