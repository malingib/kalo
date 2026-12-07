import type { Metadata } from "next";
import { SolutionsPage } from "@components/marketing/MarketingPages";

export const metadata: Metadata = {
  title: "Kalo solutions — booking for service businesses",
  description: "See how Kalo supports appointment-driven businesses, consultations, local services and teams working from shared schedules.",
  openGraph: { title: "Kalo solutions — booking for service businesses", description: "See how Kalo supports appointment-driven businesses, consultations, local services and teams working from shared schedules.", images: [{ url: "https://mobiwave.co.ke/martex-hero-nobg.webp" }] },
  robots: { index: true, follow: true },
};

export default function Page() { return <SolutionsPage />; }
