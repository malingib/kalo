# Kalo booking and WhatsApp onboarding

## Product decision

Kalo must allow a business to publish a booking page and accept bookings without connecting WhatsApp, an external messaging provider, or a payment provider.

WhatsApp is an optional communication channel, not a dependency of the scheduling engine.

## Customer experience

1. A business creates its Kalo account.
2. It configures its services, team members and availability.
3. Kalo publishes a shareable booking URL.
4. Customers can book without creating a Kalo account.
5. The business can share its booking URL through any channel.
6. Where a business WhatsApp contact number is configured, Kalo can expose a click-to-chat link using the international number format required by wa.me.
7. Clicking a wa.me link opens WhatsApp with an optional prefilled message. Kalo must never represent this as an automatically sent or delivered message.

## Communication levels

### Native booking and click-to-chat

- Available without an integration or API credential.
- Booking pages and booking lifecycle remain fully functional when WhatsApp is unavailable.
- Booking-link sharing uses WhatsApp's share composer.
- Direct business contact uses a validated international phone number.
- No QR sessions, browser automation, unofficial WhatsApp Web clients or reverse-engineered protocols.

### MobiWave WA

- Optional provider integration for businesses that need automated messaging.
- Uses the official WhatsApp Business Platform integration provided by MobiWave WA.
- Kalo owns booking state and event data; MobiWave WA owns message delivery.
- Provider disconnection or delivery failure must not roll back or invalidate a booking.
- Message status must not be shown as sent or delivered without provider evidence.

### WhatsApp Coexistence

Investigate as a preferred onboarding route for businesses already using the WhatsApp Business App. This is a feasibility item, not a promised capability.

Before enabling it, verify:
- Current Meta eligibility and supported markets.
- Embedded Signup and business verification requirements.
- Number ownership and migration constraints.
- App and platform messaging behaviour.
- Template, customer-service-window and pricing rules.
- Webhook, message-history and operational limitations.

## Engineering requirements

- Keep messaging providers behind a provider-neutral interface.
- Store business contact numbers in validated international format.
- Keep public contact details separate from private staff personal numbers.
- Support business-level and, where appropriate, individual-service contact overrides.
- Do not expose provider credentials to the browser.
- Keep consent, opt-out and audit records for automated outbound messaging.
- Keep the booking workflow independent from all optional communication integrations.

## Acceptance criteria

- A new business can publish a booking page without connecting WhatsApp or configuring API credentials.
- A customer can complete a booking without creating a Kalo account.
- A booking URL can be shared using WhatsApp's native share composer.
- A configured business contact number produces a valid wa.me direct-chat URL.
- Invalid or local-format phone numbers do not produce a direct-chat link.
- Prefilled messages are clearly presented as drafts that the user must send.
- Booking creation, confirmation, cancellation and rescheduling remain functional when WhatsApp is disconnected.
- No unofficial WhatsApp Web automation is used.
- Coexistence is not advertised as available until end-to-end eligibility and onboarding tests pass.

## Implementation sequence

1. Native booking and share links.
2. Business WhatsApp contact setting and direct-chat actions.
3. Optional MobiWave WA provider integration.
4. Coexistence feasibility and, if viable, onboarding integration.
