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


## Optional MobiWave WA provider contract

Kalo integrates with the existing MobiWave WA Developer API as a server-side provider. The integration is optional and must never block booking creation.

- Base URL: `https://wap.mobiwave.co.ke/api/v1`.
- Use the unified `POST /messages` endpoint.
- Authenticate only from the Kalo server using a workspace API key with the minimum `messages:send` scope; never expose the key to browser code.
- Include an `Idempotency-Key` on every send. Reuse the same key for uncertain retries.
- Use approved Meta templates for appointment confirmations and reminders where required by the WhatsApp customer-service window.
- A recipient must exist in the connected MobiWave WA workspace. Templates, OTP and outbound media require recorded `opted_in` consent.
- A free-form text reply to a customer-initiated inbound conversation may be sent within the 24-hour service window when consent is `unknown`; this is not marketing consent. Contacts marked `opted_out` are always blocked.
- Kalo must capture and retain explicit WhatsApp marketing/notification consent separately from the customer's phone number and booking acceptance. Never infer opt-in from providing a phone number or clicking a click-to-chat link.
- Each business connects its own MobiWave WA workspace through the authenticated `POST /api/whatsapp/integration` endpoint, supplying its API key and webhook signing secret. Kalo encrypts both with `KALO_INTEGRATION_ENCRYPTION_KEY`; the opaque per-business webhook token is stored only as a SHA-256 hash.
- Configure the MobiWave WA customer webhook with the one-time path returned by the integration endpoint: `POST /api/whatsapp/webhook/{token}`. The token selects the vendor integration; verify `X-MobiWave-Signature` against that integration's secret over the raw body and match `X-MobiWave-Delivery` to the signed event ID.
- Reconnecting rotates the webhook token. Disconnecting marks the integration inactive; do not log or expose API keys, signing secrets or webhook tokens.
- Persist inbound delivery IDs before processing. Duplicate completed deliveries are acknowledged without re-running the booking state machine. Failed deliveries may be retried with the same outbound `Idempotency-Key`.
- Outbound messages use the API key belonging to the resolved vendor integration, with the minimum `messages:send` scope. The default send URL is `https://wap.mobiwave.co.ke/api/v1/messages`; `MOBIWAVE_WA_MESSAGES_URL` is an optional server-side override.
- Set `KALO_INTEGRATION_ENCRYPTION_KEY` to a base64-encoded 32-byte key generated with `openssl rand -base64 32`. Back it up securely; losing it makes stored integration credentials undecryptable. Rotate it only with a planned decrypt-and-reencrypt migration.
- A 202 accepted response means Meta accepted the submission, not that the message was delivered. Reflect delivery states only when callback evidence exists.
- Integration sessions and inbound event idempotency are scoped by vendor. The same customer phone number can have separate conversations with separate businesses. M-Pesa STK transactions retain their vendor owner so callbacks cannot update another business's session or link a payment to another vendor's booking.
- Provider failures must be recorded as communication failures and must not undo a booking or payment.

## WhatsApp Coexistence feasibility gate

Before presenting Coexistence as a supported connection flow, verify current Meta eligibility and onboarding requirements against Meta's official documentation and a real test business. The test must establish number eligibility, Embedded Signup behaviour, app continuity, webhook delivery, template access, supported message types, message-history limitations, pricing and recovery from disconnects. Until these tests pass, label Coexistence as under investigation and do not promise that every WhatsApp Business App number can connect.
