import type { Metadata } from "next";
import { PlatformPage } from "@components/marketing/MarketingPages";

export const metadata: Metadata = {
  title: "Kalo platform — booking and scheduling",
  description: "Learn about Kalo booking and scheduling software for service businesses. Contact MobiWave Innovations for product information and onboarding.",
};

export default function Page() { return <PlatformPage />; }
