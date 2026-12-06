import dayjs from "@kalo/dayjs";
import type { Host } from "@kalo/features/bookings/lib/getHostsAndGuests";
import { sendGenericWebhookPayload } from "@kalo/features/webhooks/lib/sendPayload";
import logger from "@kalo/lib/logger";
import type { TimeUnit } from "@kalo/prisma/enums";
import { WebhookTriggerEvents } from "@kalo/prisma/enums";
import { getBooking } from "./getBooking";
import type { TTriggerNoShowPayloadSchema, TWebhook } from "./schema";
import { ZSendNoShowWebhookPayloadSchema } from "./schema";

type OriginalRescheduledBooking =
  | {
      rescheduledBy?: string | null;
    }
  | null
  | undefined;

export type Booking = Awaited<ReturnType<typeof getBooking>>;
type Webhook = TWebhook;
export type Participants = TTriggerNoShowPayloadSchema["data"][number]["participants"];
type ParticipantsWithEmail = (Participants[number] & { email?: string; isLoggedIn?: boolean })[];

export function sendWebhookPayload(
  webhook: Webhook,
  triggerEvent: WebhookTriggerEvents,
  booking: Booking & { guests?: Booking["attendees"] },
  maxStartTime: number,
  participants: ParticipantsWithEmail,
  originalRescheduledBooking?: OriginalRescheduledBooking,
  hostEmail?: string
): Promise<{ ok: boolean; status: number } | undefined> {
  const maxStartTimeHumanReadable = dayjs.unix(maxStartTime).format("YYYY-MM-DD HH:mm:ss Z");

  return sendGenericWebhookPayload({
    secretKey: webhook.secret,
    triggerEvent,
    createdAt: new Date().toISOString(),
    webhook: {
      subscriberUrl: webhook.subscriberUrl,
      appId: webhook.appId,
      payloadTemplate: webhook.payloadTemplate,
      version: webhook.version,
    },
    data: {
      title: booking.title,
      bookingId: booking.id,
      bookingUid: booking.uid,
      startTime: booking.startTime,
      attendees: booking.attendees,
      endTime: booking.endTime,
      participants,
      ...(hostEmail ? { hostEmail } : {}),
      ...(triggerEvent === WebhookTriggerEvents.AFTER_HOSTS_CAL_VIDEO_NO_SHOW
        ? { noShowHost: booking.noShowHost }
        : {}),
      ...(triggerEvent === WebhookTriggerEvents.AFTER_GUESTS_CAL_VIDEO_NO_SHOW && booking.guests
        ? { guests: booking.guests }
        : {}),
      ...(originalRescheduledBooking ? { rescheduledBy: originalRescheduledBooking.rescheduledBy } : {}),
      eventType: {
        ...booking.eventType,
        id: booking.eventTypeId,
        hosts: undefined,
        users: undefined,
      },
      webhook: {
        ...webhook,
        secret: undefined,
      },
      message:
        triggerEvent === WebhookTriggerEvents.AFTER_GUESTS_CAL_VIDEO_NO_SHOW
          ? `Guest didn't join the call or didn't join before ${maxStartTimeHumanReadable}`
          : `Host with email ${hostEmail} didn't join the call or didn't join before ${maxStartTimeHumanReadable}`,
    },
  }).catch((error) => {
    console.error(
      `Error executing webhook for event: ${triggerEvent}, URL: ${webhook.subscriberUrl}`,
      webhook,
      error
    );
    return undefined;
  });
}

export function calculateMaxStartTime(startTime: Date, time: number, timeUnit: TimeUnit): number {
  return dayjs(startTime)
    .add(time, timeUnit.toLowerCase() as dayjs.ManipulateType)
    .unix();
}

export const log = logger.getSubLogger({ prefix: ["triggerNoShowTask"] });

/**
 * Video-based attendance tracking has been retired. Return an empty result that
 * makes previously queued no-show tasks harmless rather than marking attendees
 * as absent without verified meeting data.
 */
export const prepareNoShowTrigger = async (
  payload: string
): Promise<
  | {
      booking: Booking;
      webhook: TWebhook;
      hosts: Host[];
      hostsThatDidntJoinTheCall: Host[];
      hostsThatJoinedTheCall: Host[];
      numberOfHostsThatJoined: number;
      didGuestJoinTheCall: boolean;
      guestsThatJoinedTheCall: { email: string; name: string }[];
      guestsThatDidntJoinTheCall: { email: string; name: string }[];
      originalRescheduledBooking?: OriginalRescheduledBooking;
      participants: ParticipantsWithEmail;
    }
  | undefined
> => {
  const { bookingId, webhook } = ZSendNoShowWebhookPayloadSchema.parse(JSON.parse(payload));
  const booking = await getBooking(bookingId);
  log.info("Skipping retired video-based no-show task", { bookingId, webhookId: webhook.id });

  return {
    booking,
    webhook,
    hosts: [],
    hostsThatDidntJoinTheCall: [],
    hostsThatJoinedTheCall: [],
    numberOfHostsThatJoined: 0,
    didGuestJoinTheCall: true,
    guestsThatJoinedTheCall: [],
    guestsThatDidntJoinTheCall: [],
    originalRescheduledBooking: null,
    participants: [],
  };
};
