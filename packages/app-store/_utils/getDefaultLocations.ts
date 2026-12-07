import type { z } from "zod";

import { getUsersCredentialsIncludeServiceAccountKey } from "@kalo/app-store/delegationCredential";
import type { Prisma } from "@kalo/prisma/client";
import { userMetadata as userMetadataSchema, type eventTypeLocations } from "@kalo/prisma/zod-utils";

import getApps from "../utils";
import { MeetLocationType } from "../locations";

type EventTypeLocation = z.infer<typeof eventTypeLocations>[number];

type User = {
  id: number;
  email: string;
  metadata: Prisma.JsonValue;
};

export async function getDefaultLocations(user: User): Promise<EventTypeLocation[]> {
  const defaultConferencingData = userMetadataSchema.parse(user.metadata)?.defaultConferencingApp;
  if (!defaultConferencingData || defaultConferencingData.appSlug === "daily-video") return [];

  const credentials = await getUsersCredentialsIncludeServiceAccountKey(user);

  // Google Meet is created by the Google Calendar integration, not a separate
  // video provider app. Keep existing user defaults working when Calendar is connected.
  if (defaultConferencingData.appSlug === "google-meet") {
    // Credential appId stores the app slug, not its directory name.
    const hasGoogleCalendar = credentials.some((credential) => credential.appId === "google-calendar");
    return hasGoogleCalendar ? [{ type: MeetLocationType, link: defaultConferencingData.appLink }] : [];
  }

  const foundApp = getApps(credentials, true).find((app) => app.slug === defaultConferencingData.appSlug);
  const locationType = foundApp?.locationOption?.value;
  return locationType ? [{ type: locationType, link: defaultConferencingData.appLink }] : [];
}
