import type { Metadata } from "next";
import { HowItWorksPage } from "@components/marketing/MarketingPages";

export const metadata: Metadata = {
  title: "How Kalo works — from setup to booking",
  description: "Learn about Kalo booking and scheduling software for service businesses. Contact MobiWave Innovations for product information and onboarding.",
};

export default function Page() { return <HowItWorksPage />; }
