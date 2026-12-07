import { addEventTypesToDb, mockNoTranslations } from "@kalo/testing/lib/bookingScenario/bookingScenario";
import { PrismaAppRepository } from "@kalo/features/apps/repository/PrismaAppRepository";
import { DestinationCalendarRepository } from "@kalo/features/calendars/repositories/DestinationCalendarRepository";
import { CredentialRepository } from "@kalo/features/credentials/repositories/CredentialRepository";
import { UserRepository } from "@kalo/features/users/repositories/UserRepository";
import { prisma } from "@kalo/prisma";
import { beforeEach, describe, expect, test } from "vitest";

const testUser = {
  email: "test@test.com",
  username: "test-user",
  organizationId: null,
};

const setupCredential = async (credentialInput: Record<string, unknown>) => {
  const exampleCredential = {
    id: 123,
    type: "test-credential",
    appId: "test-credential",
    userId: null,
    teamId: null,
    key: {},
  };

  return await CredentialRepository.create({ ...exampleCredential, ...credentialInput } as never);
};

describe("deleteCredential", () => {
  beforeEach(async () => {
    mockNoTranslations();
  });

  describe("individual credentials", () => {
    test("deletes a Google Calendar credential and detaches its calendars", async () => {
      const handleDeleteCredential = (await import("./handleDeleteCredential")).default;

      const user = await new UserRepository(prisma).create({
        ...testUser,
      });

      const eventTypes = await addEventTypesToDb([
        {
          id: 1,
          userId: user.id,
        },
      ]);

      await PrismaAppRepository.seedApp("googlecalendar");

      const credential = await setupCredential({
        userId: user.id,
        type: "google_calendar",
        appId: "google-calendar",
      });

      await DestinationCalendarRepository.create({
        id: 1,
        integration: "google_calendar",
        externalId: "test@google.com",
        primaryId: "test@google.com",
        userId: user.id,
        credentialId: credential.id,
      });

      await DestinationCalendarRepository.create({
        id: 2,
        integration: "google_calendar",
        externalId: "test@google.com",
        primaryId: "test@google.com",
        eventTypeId: eventTypes[0].id,
        credentialId: credential.id,
      });

      expect(await DestinationCalendarRepository.getByUserId(user.id)).toBeDefined();
      expect(await DestinationCalendarRepository.getByEventTypeId(eventTypes[0].id)).toBeDefined();

      await handleDeleteCredential({ userId: user.id, userMetadata: user.metadata, credentialId: 123 });

      expect(await DestinationCalendarRepository.getByUserId(user.id)).toBeNull();
      expect(await DestinationCalendarRepository.getByEventTypeId(eventTypes[0].id)).toBeNull();
    });
  });
});
