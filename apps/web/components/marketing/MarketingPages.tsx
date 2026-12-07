import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, CreditCard, Users, Workflow } from "lucide-react";
import { MarketingLayout, MarketingBanner } from "./SiteShell";
import { ContactForm } from "./ContactForm";

const capabilities = [
  ["Customer booking", "Publish a booking page with the services and times customers can choose. Share it on your website, social profiles, email or directly in a message.", "Public booking pages · Service selection · Live availability"],
  ["Availability management", "Set working hours, appointment durations and scheduling rules around how your business operates.", "Working hours · Appointment types · Calendar connections"],
  ["Team coordination", "Organise team members and availability in one workspace, and make it easier to see who is responsible for each appointment.", "Team workspaces · Assigned schedules · Shared visibility"],
  ["Appointment operations", "Review upcoming bookings, keep customer details together and manage changes without losing sight of the day's schedule.", "Upcoming bookings · Rescheduling · Cancellations"],
  ["Payments and deposits", "Support payment and deposit workflows where enabled for your workspace, with booking status and payment outcomes visible in the customer journey.", "Deposit-aware flows · Payment status · Reconciliation"],
  ["Connected systems", "Connect calendars and use developer capabilities to support the wider workflow around customer bookings.", "Calendar integrations · Notifications · Developer capabilities"],
];

export function PlatformPage() {
  return <MarketingLayout active="/platform"><MarketingBanner eyebrow="The Kalo platform" title="The full booking journey, not just a calendar." intro="Kalo connects customer-facing booking pages with the operational work behind every appointment. Customers can find a service and a suitable time, while your team keeps visibility over availability, responsibility and changes."/>
    <section className="mx-auto max-w-[80rem] px-5 py-16 lg:px-8 lg:py-20"><div className="grid gap-x-12 sm:grid-cols-2">{capabilities.map(([title,text,details],i)=><article key={title} className="border-b border-default py-8"><p className="text-[11px] font-semibold uppercase tracking-[.12em] text-brand">0{i+1} · Platform capability</p><h2 className="mt-4 text-xl font-semibold text-emphasis">{title}</h2><p className="mt-3 max-w-xl text-sm leading-7 text-subtle">{text}</p><p className="mt-4 text-xs font-medium leading-6 text-emphasis">{details}</p></article>)}</div></section>
  </MarketingLayout>;
}

export function SolutionsPage() {
  const items = [
    ["Appointments and consultations","Let clients choose a suitable time for consultations, professional services and scheduled sessions without a long back-and-forth.","Consultants · Clinics · Professional services"],
    ["Personal and local services","Publish service options and appointment durations so customers understand what they are booking before choosing a time.","Salons · Barbers · Wellness · Repair services"],
    ["Teams with shared schedules","Coordinate availability across people and services, and give the team a common view of bookings that need attention.","Studios · Agencies · Service teams"],
  ];
  return <MarketingLayout active="/solutions"><MarketingBanner eyebrow="Who Kalo helps" title="A clearer booking experience for service businesses." intro="Kalo is designed for businesses and professionals that work by appointment. Give customers a consistent way to request time while keeping the people delivering the service aligned."/>
    <section className="mx-auto max-w-[80rem] px-5 py-16 lg:px-8 lg:py-20"><div className="grid gap-8 md:grid-cols-3">{items.map(([title,text,examples],i)=><article key={title} className="border-t border-default pt-6"><p className="font-mono text-xs text-brand">0{i+1}</p><h2 className="mt-4 text-xl font-semibold text-emphasis">{title}</h2><p className="mt-3 text-sm leading-7 text-subtle">{text}</p><p className="mt-5 text-[11px] font-semibold uppercase tracking-wide text-subtle">{examples}</p></article>)}</div><div className="mt-14 border-t border-default pt-8"><h2 className="text-2xl font-semibold text-emphasis">A workflow that adapts to the service</h2><p className="mt-4 max-w-3xl text-sm leading-7 text-subtle">Set up the booking options customers need to see, define when your team is available and use the workspace to manage the appointments that follow. Kalo supports the operational details without forcing every service business into the same process.</p></div></section>
  </MarketingLayout>;
}

export function HowItWorksPage() {
  const steps = [
    ["Create your workspace","Set up your business profile, add the people on your team and define the services or appointment types customers can book."],
    ["Set availability","Configure working hours, appointment durations and the calendars that should inform your availability."],
    ["Publish your booking page","Share one simple link. Customers can view the options you have made available and submit their booking details."],
    ["Manage the work","Use your Kalo workspace to review bookings, coordinate the team and keep appointment changes in view."],
  ];
  return <MarketingLayout active="/how-it-works"><MarketingBanner eyebrow="From setup to scheduled" title="A clear path from your first setup to a managed schedule." intro="Start with the essentials, then build out your booking workflow as your business grows. Kalo connects the setup customers see with the schedules your team uses."/>
    <section className="mx-auto max-w-[80rem] px-5 py-16 lg:px-8 lg:py-20"><div className="grid gap-8 md:grid-cols-2">{steps.map(([title,text],i)=><article key={title} className="border-t border-default pt-6"><span className="font-mono text-xs font-semibold text-brand">0{i+1}</span><h2 className="mt-4 text-xl font-semibold text-emphasis">{title}</h2><p className="mt-3 max-w-xl text-sm leading-7 text-subtle">{text}</p></article>)}</div><div className="mt-12 flex flex-wrap gap-3"><Link href="/signup" className="inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-semibold text-white">Create workspace <ArrowRight size={15}/></Link><Link href="/contact" className="inline-flex h-11 items-center rounded-full border border-default px-6 text-sm font-semibold text-emphasis">Talk to our team</Link></div></section>
  </MarketingLayout>;
}

export function AboutPage() {
  return <MarketingLayout active="/about"><MarketingBanner eyebrow="About Kalo" title="Scheduling software built around the work behind every booking." intro="Kalo is an appointment booking and scheduling platform from MobiWave Innovations Ltd. It brings services, availability, team schedules and customer appointments into one organised workspace."/>
    <section className="mx-auto grid max-w-[80rem] gap-10 px-5 py-16 md:grid-cols-2 lg:px-8 lg:py-20"><div><h2 className="text-2xl font-semibold text-emphasis">Built for appointment-driven businesses</h2><p className="mt-4 text-sm leading-7 text-subtle">A booking is more than a time slot. It connects a service, a customer, availability and the person responsible for delivering the work. Kalo helps businesses manage those details in a shared system.</p></div><div><h2 className="text-2xl font-semibold text-emphasis">Developed by MobiWave Innovations Ltd</h2><p className="mt-4 text-sm leading-7 text-subtle">MobiWave builds software and communication systems for organisations. Kalo extends that product experience into booking and scheduling workflows for service businesses.</p><a href="https://mobiwave.co.ke" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-brand">MobiWave Innovations <ArrowRight size={15}/></a></div></section>
  </MarketingLayout>;
}

export function ContactPage() {
  return <MarketingLayout active="/contact"><MarketingBanner eyebrow="Contact Kalo" title="Let's talk about your booking workflow." intro="Ask about Kalo, onboarding, team scheduling, calendar connections or payment-related booking workflows. The MobiWave team can help you understand whether the platform fits your business."/>
    <section className="mx-auto grid max-w-[80rem] gap-12 px-5 py-16 lg:grid-cols-[.7fr_1.3fr] lg:px-8 lg:py-20"><div className="space-y-7"><div className="flex gap-4"><Users className="mt-1 text-brand"/><div><h2 className="font-semibold text-emphasis">Product and onboarding</h2><p className="mt-1 text-sm leading-7 text-subtle">Discuss your service setup, booking flow and team requirements.</p></div></div><div className="flex gap-4"><CalendarDays className="mt-1 text-brand"/><div><h2 className="font-semibold text-emphasis">Scheduling workflows</h2><p className="mt-1 text-sm leading-7 text-subtle">Tell us how customers book and how your team manages availability.</p></div></div><div className="flex gap-4"><Clock3 className="mt-1 text-brand"/><div><h2 className="font-semibold text-emphasis">Direct contact</h2><p className="mt-1 text-sm leading-7 text-subtle"><a href="mailto:info@mobiwave.co.ke" className="hover:text-emphasis">info@mobiwave.co.ke</a><br/><a href="tel:+254736427842">+254 736 427 842</a></p></div></div><div className="flex gap-4"><CreditCard className="mt-1 text-brand"/><div><h2 className="font-semibold text-emphasis">Payments and deposits</h2><p className="mt-1 text-sm leading-7 text-subtle">Ask about payment workflows available for your workspace.</p></div></div></div><ContactForm/></section>
  </MarketingLayout>;
}
