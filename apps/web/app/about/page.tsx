import type { Metadata } from "next";
import { AboutPage } from "@components/marketing/MarketingPages";

export const metadata: Metadata = {
  title: "About Kalo — MobiWave Innovations",
  description: "Learn about Kalo booking and scheduling software for service businesses. Contact MobiWave Innovations for product information and onboarding.",
};

export default function Page() { return <AboutPage />; }
