import type { Metadata } from "next";
import { ContactPage } from "@components/marketing/MarketingPages";

export const metadata: Metadata = {
  title: "Contact Kalo — speak to MobiWave",
  description: "Learn about Kalo booking and scheduling software for service businesses. Contact MobiWave Innovations for product information and onboarding.",
};

export default function Page() { return <ContactPage />; }
