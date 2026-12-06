import { sdkActionManager } from "@kalo/lib/sdk-event";

export function handleEvent(event: { detail: Record<string, unknown> & { type: string } }) {
  const { type: name, ...data } = event.detail;

  // Don't forward internal events. These are used by the embed to make decisions.
  if (name.startsWith("__")) return false;

  // Preserve the booking/reschedule event bridge without loading analytics vendors.
  if (window.opener) {
    window.opener.postMessage(
      {
        type: `CAL:${name}`,
        ...data,
      },
      "*"
    );
  }

  return true;
}

export default function BookingPageTagManager(_props: { eventType: unknown }) {
  return null;
}

if (typeof window !== "undefined") {
  sdkActionManager?.on("*", handleEvent);
}
