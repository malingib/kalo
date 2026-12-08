import { expect } from "@playwright/test";

import { test } from "./lib/fixtures";

test.describe.configure({ mode: "parallel" });

test.describe("Settings/admin tests", () => {
  test("should render /settings/admin page", async ({ page, users, context }) => {
    const user = await users.create({
      role: "ADMIN",
    });
    await user.apiLogin();

    await page.goto("/settings/admin");

    await page.waitForLoadState();

    const locator = page.getByRole("heading", { name: "Feature Flags" });

    await expect(locator).toBeVisible();
    await expect(page.getByTestId("platform-admin-workspace-banner")).toBeVisible();
    const dashboardLink = page.getByRole("link", { name: "Back to Platform Dashboard" });
    await expect(dashboardLink).toHaveAttribute("href", "/settings/admin/tenants");
    await dashboardLink.click();
    await expect(page).toHaveURL(new RegExp("/settings/admin/tenants$"));
    await expect(page.getByText("Provision a tenant")).toBeVisible();
    await expect(page.getByText("Platform Admin", { exact: true })).toBeVisible();
  });
});
