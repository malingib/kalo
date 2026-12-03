/**
 * Creates a WhatsApp share URL for a public Kalo booking page.
 *
 * This opens the customer's WhatsApp share composer. It does not send a
 * message or require a WhatsApp Business Platform connection.
 */
export function buildWhatsAppShareLink({
  bookingUrl,
  eventTitle,
}: {
  bookingUrl: string;
  eventTitle: string;
}): string {
  const message = "Book " + eventTitle + " on Kalo: " + bookingUrl;
  return "https://wa.me/?text=" + encodeURIComponent(message);
}

/**
 * Creates a direct WhatsApp chat URL for a business contact.
 *
 * The number must include its international country code (for example,
 * 2547XXXXXXXX for Kenya). This only opens WhatsApp with a prefilled message;
 * it never sends a message or requires WhatsApp Business Platform credentials.
 */
export function buildWhatsAppContactLink({
  phoneNumber,
  message,
}: {
  phoneNumber: string;
  message?: string;
}): string | null {
  // Accept only an international number with optional presentation separators.
  // Do not silently strip arbitrary text (for example, "call me 254...") into a valid link.
  if (!/^\+?[0-9\s().-]+$/.test(phoneNumber.trim())) {
    return null;
  }

  const normalizedPhone = phoneNumber.replace(/[\s().-]/g, "").replace(/^\+/, "");

  // wa.me requires an international number without a leading plus sign.
  if (!/^[1-9]\d{7,14}$/.test(normalizedPhone)) {
    return null;
  }

  const query = message ? "?text=" + encodeURIComponent(message) : "";
  return "https://wa.me/" + normalizedPhone + query;
}
