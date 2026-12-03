import { describe, expect, it } from "vitest";
import { buildWhatsAppShareLink } from "./buildWhatsAppShareLink";

describe("buildWhatsAppShareLink", () => {
  it("opens WhatsApp with an encoded booking title and URL", () => {
    const url = buildWhatsAppShareLink({
      bookingUrl: "https://kalo.mobiwave.co.ke/brighton/consultation",
      eventTitle: "Business consultation",
    });

    expect(url).toBe(
      "https://wa.me/?text=Book%20Business%20consultation%20on%20Kalo%3A%20https%3A%2F%2Fkalo.mobiwave.co.ke%2Fbrighton%2Fconsultation"
    );
  });

  it("does not require a recipient phone number or API credentials", () => {
    const url = new URL(
      buildWhatsAppShareLink({
        bookingUrl: "https://kalo.mobiwave.co.ke/team/consultation",
        eventTitle: "Consultation",
      })
    );

    expect(url.origin).toBe("https://wa.me");
    expect(url.searchParams.get("text")).toContain("https://kalo.mobiwave.co.ke/team/consultation");
  });
});
