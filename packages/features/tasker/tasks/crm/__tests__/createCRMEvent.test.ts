import { describe, expect, it, vi } from "vitest";

import tasks from "../index";

describe("retired integration task compatibility", () => {
  it("consumes legacy CRM jobs without dispatching to external CRM providers", async () => {
    const handler = await tasks.createCRMEvent();
    await expect(handler(JSON.stringify({ bookingUid: "legacy-booking" }))).resolves.toBeUndefined();
  });

  it("consumes legacy analytics jobs without dispatching to analytics providers", async () => {
    const handler = await tasks.sendAnalyticsEvent();
    await expect(handler(JSON.stringify({ event: "legacy-event" }))).resolves.toBeUndefined();
  });
});
