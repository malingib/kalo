import type { Metadata } from "next";
import { AboutPage } from "@components/marketing/MarketingPages";

export const metadata: Metadata = {
  title: "About Kalo — MobiWave Innovations Ltd",
  description: "Learn about Kalo, an online booking and scheduling platform from MobiWave Innovations Ltd for appointment-driven businesses.",
  openGraph: { title: "About Kalo — MobiWave Innovations Ltd", description: "Learn about Kalo, an online booking and scheduling platform from MobiWave Innovations Ltd for appointment-driven businesses.", images: [{ url: "https://mobiwave.co.ke/martex-hero-nobg.webp" }] },
  robots: { index: true, follow: true },
};

export default function Page() { return <AboutPage />; }
