import type { CalendarEvent, EventBusyDate } from "./Calendar";
import type { CredentialPayload } from "./Credential";
import type { PartialReference } from "./EventManager";

export interface VideoCallData {
  type: string;
  id: string;
  password: string;
  url: string;
}

/**
 * Legacy adapter contract retained for compatibility with old booking
 * references. Kalo no longer ships third-party video adapters.
 */
export type VideoApiAdapter =
  | {
      createMeeting(event: CalendarEvent): Promise<VideoCallData>;
      updateMeeting(bookingRef: PartialReference, event: CalendarEvent): Promise<VideoCallData>;
      deleteMeeting(uid: string): Promise<unknown>;
      getAvailability(dateFrom?: string, dateTo?: string): Promise<EventBusyDate[]>;
    }
  | undefined;

export type VideoApiAdapterFactory = (credential: CredentialPayload) => VideoApiAdapter;
