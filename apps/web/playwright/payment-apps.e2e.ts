import { expect } from "@playwright/test";
import { test } from "./lib/fixtures";

test.describe.configure({ mode: "parallel" });
test.afterEach(({ users }) => users.deleteAll());

test.describe("Payment app catalogue", () => {
  test("does not offer retired payment integrations", async ({ page, users }) => {
    const user = await users.create();
    await user.apiLogin();

    const paymentEvent = user.eventTypes.find((item) => item.slug === "paid");
    expect(paymentEvent).not.toBeNull();

    await page.goto(`event-types/${paymentEvent?.id}?tabName=apps`);
    await expect(page.getByTestId("vertical-tab-apps").first()).toHaveAttribute("aria-current", "page");

    // These providers were intentionally removed from Kalo's supported
    // integration catalogue. Keep the public UI regression check aligned
    // with the retained payment methods rather than testing retired setup flows.
    for (const provider of ["Alby", "PayPal", "Stripe", "BTCPay", "HitPay"]) {
      await expect(page.getByText(provider, { exact: true })).toHaveCount(0);
    }
  });
});
