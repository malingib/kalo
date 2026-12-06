import type { TTriggerNoShowPayloadSchema } from "./schema";

/**
 * Video-based attendance lookup is disabled. An empty result prevents legacy
 * queued no-show tasks from incorrectly marking attendees absent.
 */
export const getMeetingSessionsFromRoomName = async (
  _roomName: string
): Promise<TTriggerNoShowPayloadSchema> => ({ total_count: 0, data: [] });
