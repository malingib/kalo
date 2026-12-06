import type { GetRecordingsResponseSchema, GetAccessLinkResponseSchema } from "@kalo/prisma/zod-utils";
import type { CalendarEvent, EventBusyDate } from "@kalo/types/Calendar";
import type { CredentialPayload, CredentialForCalendarService } from "@kalo/types/Credential";
import type { EventResult, PartialReference } from "@kalo/types/EventManager";
import type { VideoCallData } from "@kalo/types/VideoApiAdapter";

/**
 * Video integrations have been retired from the Kalo app store.
 * These compatibility exports deliberately do not create external meetings.
 * Static meeting links and calendar-native Google Meet / Teams remain supported.
 */
export const getBusyVideoTimes = async (_credentials: CredentialPayload[]): Promise<EventBusyDate[]> => [];

export const createMeeting = async (
  credential: CredentialPayload | CredentialForCalendarService,
  calEvent: CalendarEvent
): Promise<EventResult<VideoCallData>> => ({
  appName: credential.appName || credential.appId || "",
  type: credential.type,
  uid: calEvent.uid || "",
  originalEvent: calEvent,
  success: false,
});

export const updateMeeting = async (
  credential: CredentialPayload | CredentialForCalendarService,
  calEvent: CalendarEvent,
  _bookingRef: PartialReference | null
): Promise<EventResult<VideoCallData>> => ({
  appName: credential.appName || credential.appId || "",
  type: credential.type,
  uid: calEvent.uid || "",
  originalEvent: calEvent,
  success: false,
});

export const deleteMeeting = async (
  _credential: CredentialPayload | CredentialForCalendarService | null,
  _uid: string
): Promise<unknown> => ({});

export const createInstantMeetingWithCalVideo = async (_endTime: string): Promise<undefined> => undefined;

export const getRecordingsOfCalVideoByRoomName = async (
  _roomName: string
): Promise<GetRecordingsResponseSchema | undefined> => undefined;

export const getDownloadLinkOfCalVideoByRecordingId = async (
  _recordingId: string
): Promise<GetAccessLinkResponseSchema | undefined> => undefined;

export const getAllTranscriptsAccessLinkFromRoomName = async (_roomName: string): Promise<undefined> => undefined;

export const getAllTranscriptsAccessLinkFromMeetingId = async (_meetingId: string): Promise<undefined> => undefined;

export const submitBatchProcessorTranscriptionJob = async (_recordingId: string): Promise<undefined> => undefined;

export const getTranscriptsAccessLinkFromRecordingId = async (_recordingId: string): Promise<undefined> => undefined;

export const checkIfRoomNameMatchesInRecording = async (
  _roomName: string,
  _recordingId: string
): Promise<undefined> => undefined;

export const getCalVideoMeetingSessionsByRoomName = async (
  _roomName: string
): Promise<{ data: never[] }> => ({ data: [] });
