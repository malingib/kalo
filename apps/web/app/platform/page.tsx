import type { Metadata } from "next";
import { PlatformPage } from "@components/marketing/MarketingPages";

export const metadata: Metadata = {
  title: "The Kalo platform — online booking and scheduling",
  description: "Explore Kalo capabilities for customer booking pages, service availability, team scheduling, appointment operations, payment-related workflows and integrations.",
  openGraph: { title: "The Kalo platform — online booking and scheduling", description: "Explore Kalo capabilities for customer booking pages, service availability, team scheduling, appointment operations, payment-related workflows and integrations.", images: [{ url: "https://mobiwave.co.ke/martex-hero-nobg.webp" }] },
  robots: { index: true, follow: true },
};

export default function Page() { return <PlatformPage />; }
