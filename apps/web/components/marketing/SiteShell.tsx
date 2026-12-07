import Link from "next/link";
import type { ReactNode } from "react";

const links = [
  { label: "Home", href: "/" },
  { label: "Platform", href: "/platform" },
  { label: "Solutions", href: "/solutions" },
  { label: "How it works", href: "/how-it-works" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
];

export function SiteHeader({ active = "/" }: { active?: string }) {
  return <header className="sticky top-0 z-40 border-b border-default bg-default/95 backdrop-blur">
    <div className="mx-auto flex min-h-[76px] max-w-[80rem] items-center justify-between gap-5 px-5 lg:px-8">
      <Link href="/" aria-label="Kalo home" className="inline-flex items-center gap-3">
        <img src="/api/logo" alt="Kalo" className="h-9 w-auto"/>
        <span className="hidden text-xs font-medium text-subtle sm:inline">Booking and scheduling</span>
      </Link>
      <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
        {links.map((item) => <Link key={item.href} href={item.href} aria-current={active === item.href ? "page" : undefined} className={`text-sm font-medium transition-colors hover:text-emphasis ${active === item.href ? "text-emphasis" : "text-subtle"}`}>{item.label}</Link>)}
      </nav>
      <div className="hidden items-center gap-2 lg:flex">
        <Link href="/auth/login" className="rounded-full px-4 py-2.5 text-sm font-semibold text-emphasis hover:bg-subtle">Log in</Link>
        <Link href="/signup" className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">Create workspace</Link>
      </div>
      <details className="relative lg:hidden">
        <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-lg border border-default text-emphasis" aria-label="Open navigation"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round"/></svg></summary>
        <nav className="absolute right-0 top-12 flex w-64 flex-col gap-1 rounded-xl border border-default bg-default p-2 shadow-xl" aria-label="Mobile navigation">
          {links.map((item)=><Link key={item.href} href={item.href} className="rounded-lg px-3 py-2.5 text-sm text-emphasis hover:bg-subtle">{item.label}</Link>)}
          <Link href="/auth/login" className="rounded-lg px-3 py-2.5 text-sm text-emphasis">Log in</Link>
          <Link href="/signup" className="rounded-lg bg-brand px-3 py-2.5 text-sm font-semibold text-white">Create workspace</Link>
        </nav>
      </details>
    </div>
  </header>;
}

export function SiteFooter() {
  return <footer className="border-t border-default bg-default">
    <div className="mx-auto grid max-w-[80rem] gap-8 px-5 py-10 sm:px-8 md:grid-cols-[1.2fr_1fr] lg:px-8">
      <div><Link href="/" className="font-semibold text-emphasis">Kalo</Link><p className="mt-3 max-w-md text-xs leading-6 text-subtle">Booking and scheduling software for appointment-driven businesses, by MobiWave Innovations Ltd.</p></div>
      <div className="flex flex-wrap content-start gap-x-6 gap-y-3 text-sm text-subtle">{links.slice(1).map((item)=><Link key={item.href} href={item.href} className="hover:text-emphasis">{item.label}</Link>)}<Link href="/auth/login" className="hover:text-emphasis">Log in</Link></div>
    </div>
    <div className="border-t border-default"><p className="mx-auto max-w-[80rem] px-5 py-5 text-xs text-subtle lg:px-8">© {new Date().getFullYear()} Kalo. All rights reserved.</p></div>
  </footer>;
}

export function MarketingLayout({ active, children }: { active: string; children: ReactNode }) {
  return <div className="min-h-screen bg-default text-default"><SiteHeader active={active}/><main>{children}</main><SiteFooter/></div>;
}

export function MarketingBanner({ eyebrow, title, intro }: { eyebrow: string; title: string; intro: string }) {
  return <section className="bg-subtle"><div className="mx-auto max-w-[80rem] px-5 py-16 lg:px-8 lg:py-20"><p className="text-[11px] font-semibold uppercase tracking-[.14em] text-brand">{eyebrow}</p><h1 className="mt-5 max-w-4xl text-[clamp(2.6rem,5vw,4.4rem)] font-semibold leading-[1.03] tracking-[-.055em] text-emphasis">{title}</h1><p className="mt-6 max-w-3xl text-base leading-8 text-subtle sm:text-lg">{intro}</p></div></section>;
}
