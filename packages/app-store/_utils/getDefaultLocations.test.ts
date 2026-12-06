import prismaMock from "@kalo/testing/lib/__mocks__/prisma";
import { getGoogleCalendarCredential, TestData } from "@kalo/testing/lib/bookingScenario/bookingScenario";
import { describe, expect, it } from "vitest";

import { MeetLocationType } from "../locations";
import { getDefaultLocations } from "./getDefaultLocations";

type User = {
  id: number;
  email: string;
  name?: string;
  metadata: {
    defaultConferencingApp?: {
      appSlug: string;
      appLink: string;
    };
  };
  credentials?: Array<{
    appId: string;
    type: string;
    key: Record<string, unknown>;
  }>;
};

describe("getDefaultLocations", () => {
  it("returns the Google Meet location when Google Calendar is connected", async () => {
    const user: User = {
      id: 101,
      email: "test@example.com",
      metadata: {
        defaultConferencingApp: {
          appSlug: "google-meet",
          appLink: "https://example.com/meeting",
        },
      },
      credentials: [getGoogleCalendarCredential()],
    };
    await mockUser(user);
    await addAppsToDb([TestData.apps["google-calendar"]]);

    const result = await getDefaultLocations(user);
    expect(result).toEqual([{ link: "https://example.com/meeting", type: MeetLocationType }]);
  });

  it("does not invent a video provider when no default conferencing app is configured", async () => {
    const user: User = {
      id: 101,
      email: "test@example.com",
      metadata: {},
    };
    await mockUser(user);

    expect(await getDefaultLocations(user)).toEqual([]);
  });

  it("ignores legacy Daily defaults", async () => {
    const user: User = {
      id: 101,
      email: "test@example.com",
      metadata: {
        defaultConferencingApp: {
          appSlug: "daily-video",
          appLink: "https://example.com/legacy-room",
        },
      },
    };
    await mockUser(user);

    expect(await getDefaultLocations(user)).toEqual([]);
  });
});

async function mockUser(user: User) {
  const userToCreate: any = {
    ...TestData.users.example,
    ...user,
  };
  if (user.credentials) {
    userToCreate.credentials = {
      createMany: {
        data: user.credentials,
      },
    };
  }
  return await prismaMock.user.create({ data: userToCreate });
}

async function addAppsToDb(apps: any[]) {
  await prismaMock.app.createMany({
    data: apps.map((app) => ({ ...app, enabled: true })),
  });
}
