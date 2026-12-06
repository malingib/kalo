import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockPrepareNoShowTrigger, mockSendWebhookPayload } = vi.hoisted(() => ({
  mockPrepareNoShowTrigger: vi.fn(),
  mockSendWebhookPayload: vi.fn(),
}));

vi.mock("./common", () => ({
  prepareNoShowTrigger: mockPrepareNoShowTrigger,
  calculateMaxStartTime: vi.fn(),
  log: { info: vi.fn(), error: vi.fn() },
  sendWebhookPayload: mockSendWebhookPayload,
}));

import { triggerHostNoShow } from "./triggerHostNoShow";

describe("retired video host no-show task", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrepareNoShowTrigger.mockResolvedValue(undefined);
  });

  it("does not process or emit no-show events for retired video meetings", async () => {
    await triggerHostNoShow("{}");

    expect(mockPrepareNoShowTrigger).toHaveBeenCalledWith("{}");
    expect(mockSendWebhookPayload).not.toHaveBeenCalled();
  });
});
