import type { Metadata } from "next";
import { ContactPage } from "@components/marketing/MarketingPages";

export const metadata: Metadata = {
  title: "Contact Kalo — speak to the MobiWave team",
  description: "Contact MobiWave about Kalo product information, onboarding, team scheduling, calendar connections and booking workflows.",
  openGraph: { title: "Contact Kalo — speak to the MobiWave team", description: "Contact MobiWave about Kalo product information, onboarding, team scheduling, calendar connections and booking workflows.", images: [{ url: "https://mobiwave.co.ke/martex-hero-nobg.webp" }] },
  robots: { index: true, follow: true },
};

export default function Page() { return <ContactPage />; }
