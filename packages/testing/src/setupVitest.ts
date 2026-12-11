import process from "node:process";
import type { CalendarService } from "@kalo/types/Calendar";
import matchers from "@testing-library/jest-dom/matchers";
import ResizeObserver from "resize-observer-polyfill";
import { expect, vi } from "vitest";
import createFetchMock from "vitest-fetch-mock";

global.ResizeObserver = ResizeObserver;

if (typeof window !== "undefined") {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

const fetchMocker = createFetchMock(vi);

// sets globalThis.fetch and globalThis.fetchMock to our mocked version
fetchMocker.enableMocks();

expect.extend(matchers);

class MockExchangeCalendarService implements CalendarService {
  async createEvent() {
    return {
      uid: "mock",
      id: "mock",
      password: "",
      type: "",
      url: "",
      additionalInfo: {},
    };
  }
  async updateEvent() {
    return {
      uid: "mock",
      id: "mock",
      password: "",
      type: "",
      url: "",
      additionalInfo: {},
    };
  }
  async deleteEvent() {}
  async getAvailability() {
    return [];
  }
  async listCalendars() {
    return [];
  }
}

vi.mock("@kalo/exchangecalendar/lib/CalendarService", () => ({
  default: MockExchangeCalendarService,
}));

vi.mock("@kalo/exchange2013calendar/lib/CalendarService", () => ({
  default: MockExchangeCalendarService,
}));

vi.mock("@kalo/exchange2016calendar/lib/CalendarService", () => ({
  default: MockExchangeCalendarService,
}));


/**
 * Keep legacy conferencing metadata available only to test fixtures. Extend
 * the generated catalogue while preserving every real export; production
 * app-store generation and runtime metadata remain unchanged.
 */
vi.mock("@kalo/app-store/apps.metadata.generated", async (importOriginal) => {
  const original = await importOriginal<typeof import("@kalo/app-store/apps.metadata.generated")>();
  const legacyTestApp = ({
    name,
    slug,
    type,
    dirName,
  }: {
    name: string;
    slug: string;
    type: string;
    dirName: string;
  }) => ({
    ...original.appStoreMetadata.googlecalendar,
    name,
    title: name,
    slug,
    type,
    dirName,
    category: "video",
    categories: ["video"],
    variant: "conferencing",
  });

  return {
    ...original,
    appStoreMetadata: {
      ...original.appStoreMetadata,
      dailyvideo: legacyTestApp({
        name: "Daily Video",
        slug: "daily-video",
        type: "daily_video",
        dirName: "dailyvideo",
      }),
      googlemeet: legacyTestApp({
        name: "Google Meet",
        slug: "google-meet",
        type: "google:meet",
        dirName: "googlemeet",
      }),
      googlevideo: legacyTestApp({
        name: "Google Video",
        slug: "googlevideo",
        type: "google_video",
        dirName: "googlevideo",
      }),
      zoomvideo: legacyTestApp({
        name: "Zoom",
        slug: "zoom",
        type: "zoom_video",
        dirName: "zoomvideo",
      }),
    },
  };
});

/**
 * Resolve the test-only legacy conferencing catalogue through the exact
 * appStoreMetaData module consumed by EventManager/getApps. The generated
 * catalogue mock alone can be bypassed by relative imports in the app-store
 * package, leaving historical credentials invisible to the test adapter.
 */
vi.mock("@kalo/app-store/appStoreMetaData", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@kalo/app-store/appStoreMetaData")>();
  const legacyTestApp = ({
    name,
    slug,
    type,
    dirName,
  }: {
    name: string;
    slug: string;
    type: string;
    dirName: string;
  }) => ({
    ...actual.appStoreMetadata.googlecalendar,
    name,
    title: name,
    slug,
    type,
    dirName,
    category: "video",
    categories: ["video"],
    variant: "conferencing",
  });

  return {
    ...actual,
    appStoreMetadata: {
      ...actual.appStoreMetadata,
      dailyvideo: legacyTestApp({
        name: "Daily Video",
        slug: "daily-video",
        type: "daily_video",
        dirName: "dailyvideo",
      }),
      googlemeet: legacyTestApp({
        name: "Google Meet",
        slug: "google-meet",
        type: "google:meet",
        dirName: "googlemeet",
      }),
      googlevideo: legacyTestApp({
        name: "Google Video",
        slug: "googlevideo",
        type: "google_video",
        dirName: "googlevideo",
      }),
      zoomvideo: legacyTestApp({
        name: "Zoom",
        slug: "zoom",
        type: "zoom_video",
        dirName: "zoomvideo",
      }),
    },
  };
});

/**
 * Legacy video locations are absent from the production app catalogue. Keep
 * their historical location types available to booking fixtures only, while
 * delegating every other location lookup to the real implementation.
 */
vi.mock("@kalo/app-store/locations", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@kalo/app-store/locations")>();
  return {
    ...actual,
    getLocationFromApp: (locationType: string) => {
      if (locationType === actual.MeetLocationType) {
        return { type: actual.MeetLocationType, linkType: "dynamic" };
      }
      if (locationType === actual.DailyLocationType) {
        return { type: "daily_video", linkType: "dynamic" };
      }
      if (locationType.toLowerCase().includes("zoom")) {
        return { type: "zoom_video", linkType: "dynamic" };
      }
      return actual.getLocationFromApp(locationType);
    },
  };
});

const MOCK_PAYMENT_UID = "MOCK_PAYMENT_UID";

function createMockPaymentService(_credentials?: unknown) {
  return {
    async create(
      payment: { amount: number; currency: string },
      bookingId: number,
      _userId: number,
      _username: string | null,
      _bookerName: string | null,
      paymentOption: string,
      _bookerEmail: string,
      _bookerPhoneNumber?: string | null,
      _selectedEventTypeTitle?: string,
      _eventTitle?: string
    ) {
      const { default: prismaMock } = await import("@kalo/testing/lib/__mocks__/prisma");
      const externalId = "mock_payment_external_id";

      const paymentCreateData = {
        uid: MOCK_PAYMENT_UID,
        appId: null,
        bookingId,
        fee: 10,
        success: false,
        refunded: false,
        data: {},
        externalId,
        paymentOption,
        amount: payment.amount,
        currency: payment.currency,
      };

      const createdPayment = await prismaMock.payment.create({
        data: paymentCreateData,
      });

      return createdPayment;
    },
    async collectCard() {
      return { success: true };
    },
    async chargeCard() {
      return { success: true };
    },
    async refund() {
      return { success: true };
    },
    async deletePayment() {
      return { success: true };
    },
    async afterPayment(
      event: Record<string, unknown>,
      _booking: Record<string, unknown>,
      paymentData: { paymentOption?: string; amount: number; currency: string }
    ) {
      const { sendAwaitingPaymentEmailAndSMS } = await import("@kalo/emails/email-manager");
      await sendAwaitingPaymentEmailAndSMS({
        ...event,
        paymentInfo: {
          link: "http://mock-payment.example.com/",
          paymentOption: paymentData.paymentOption || "ON_BOOKING",
          amount: paymentData.amount,
          currency: paymentData.currency,
        },
      });
      return { success: true };
    },
  };
}

vi.mock("@kalo/app-store/mpesa/lib/PaymentService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@kalo/app-store/mpesa/lib/PaymentService")>()),
  BuildPaymentService: createMockPaymentService,
}));

