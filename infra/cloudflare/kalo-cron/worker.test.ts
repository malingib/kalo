import { describe, expect, it } from "vitest";

import { scheduledJobs } from "./worker";

describe("Kalo Cloudflare cron schedule", () => {
  it("runs M-Pesa subscription renewals every ten minutes", () => {
    const due = scheduledJobs(new Date("2026-12-03T12:20:00.000Z"));
    const notDue = scheduledJobs(new Date("2026-12-03T12:21:00.000Z"));

    expect(due.filter((job) => job.path === "/api/cron/mpesa-subscriptions")).toHaveLength(1);
    expect(notDue.some((job) => job.path === "/api/cron/mpesa-subscriptions")).toBe(false);
  });

  it("retains the existing minute, five-minute, and fifteen-minute jobs", () => {
    const jobs = scheduledJobs(new Date("2026-12-03T12:15:00.000Z"));
    const paths = jobs.map((job) => job.path);

    expect(paths).toContain("/api/tasks/cron");
    expect(paths).toContain("/api/cron/calendar-subscriptions");
    expect(paths).toContain("/api/cron/selected-calendars");
    expect(paths).toContain("/api/cron/cancelStaleWhatsappReservations");
    expect(paths).not.toContain("/api/cron/mpesa-subscriptions");
  });

  it("retains the UTC midnight cleanup job", () => {
    const paths = scheduledJobs(new Date("2026-12-04T00:00:00.000Z")).map((job) => job.path);

    expect(paths).toContain("/api/tasks/cleanup");
    expect(paths).toContain("/api/cron/mpesa-subscriptions");
  });

  it("retains the daily calendar cleanup at 03:00 UTC", () => {
    const paths = scheduledJobs(new Date("2026-12-04T03:00:00.000Z")).map((job) => job.path);

    expect(paths).toContain("/api/cron/calendar-subscriptions-cleanup");
    expect(paths).toContain("/api/cron/mpesa-subscriptions");
  });
});
