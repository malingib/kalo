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

  it("opens a direct chat using an international business number", async () => {
    const { buildWhatsAppContactLink } = await import("./buildWhatsAppShareLink");

    expect(
      buildWhatsAppContactLink({
        phoneNumber: "+254 712 345 678",
        message: "Hello, I would like to ask about my Kalo booking.",
      })
    ).toBe(
      "https://wa.me/254712345678?text=Hello%2C%20I%20would%20like%20to%20ask%20about%20my%20Kalo%20booking."
    );
  });

  it("rejects local-format and invalid phone numbers instead of creating a broken link", async () => {
    const { buildWhatsAppContactLink } = await import("./buildWhatsAppShareLink");

    expect(buildWhatsAppContactLink({ phoneNumber: "0712345678" })).toBeNull();
    expect(buildWhatsAppContactLink({ phoneNumber: "not-a-number" })).toBeNull();
    expect(buildWhatsAppContactLink({ phoneNumber: "+254" })).toBeNull();
  });

  it("can open a direct chat without a prefilled message", async () => {
    const { buildWhatsAppContactLink } = await import("./buildWhatsAppShareLink");

    expect(buildWhatsAppContactLink({ phoneNumber: "254712345678" })).toBe(
      "https://wa.me/254712345678"
    );
  });
