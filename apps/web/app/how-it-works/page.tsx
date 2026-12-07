import type { Metadata } from "next";
import { HowItWorksPage } from "@components/marketing/MarketingPages";

export const metadata: Metadata = {
  title: "How Kalo works — from setup to scheduled bookings",
  description: "Learn how to create a Kalo workspace, set services and availability, publish a booking page and manage appointments.",
  openGraph: { title: "How Kalo works — from setup to scheduled bookings", description: "Learn how to create a Kalo workspace, set services and availability, publish a booking page and manage appointments.", images: [{ url: "https://mobiwave.co.ke/martex-hero-nobg.webp" }] },
  robots: { index: true, follow: true },
};

export default function Page() { return <HowItWorksPage />; }
