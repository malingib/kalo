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
  const message = `Book ${eventTitle} on Kalo: ${bookingUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
