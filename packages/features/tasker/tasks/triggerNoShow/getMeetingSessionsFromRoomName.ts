import type { TTriggerNoShowPayloadSchema } from "./schema";

/**
 * Kalo no longer provisions video meetings, so there are no provider meeting
 * sessions to query. This typed empty result keeps old scheduled tasks safe.
 */
export const getMeetingSessionsFromRoomName = async (
  _roomName: string
): Promise<TTriggerNoShowPayloadSchema> => ({ data: [] });
