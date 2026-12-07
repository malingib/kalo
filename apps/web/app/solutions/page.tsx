import type { Metadata } from "next";
import { SolutionsPage } from "@components/marketing/MarketingPages";

export const metadata: Metadata = {
  title: "Kalo solutions — appointment-driven businesses",
  description: "Learn about Kalo booking and scheduling software for service businesses. Contact MobiWave Innovations for product information and onboarding.",
};

export default function Page() { return <SolutionsPage />; }
