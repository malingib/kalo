import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import BookingPageTagManager, { handleEvent } from "./BookingPageTagManager";

afterEach(() => {
  cleanup();
  Object.defineProperty(window, "opener", { configurable: true, value: null });
});

describe("BookingPageTagManager", () => {
  it("does not inject third-party analytics scripts", () => {
    const { container } = render(<BookingPageTagManager eventType={{ metadata: { apps: {} } }} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("handleEvent", () => {
  it("does not forward internal events", () => {
    const postMessage = vi.fn();
    Object.defineProperty(window, "opener", { configurable: true, value: { postMessage } });

    expect(handleEvent({ detail: { type: "__internal", value: 1 } })).toBe(false);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it("forwards public booking events to the opener for rescheduling flows", () => {
    const postMessage = vi.fn();
    Object.defineProperty(window, "opener", { configurable: true, value: { postMessage } });

    expect(handleEvent({ detail: { type: "bookingSuccessful", bookingUid: "booking-123" } })).toBe(true);
    expect(postMessage).toHaveBeenCalledWith(
      { type: "CAL:bookingSuccessful", bookingUid: "booking-123" },
      "*"
    );
  });
});
