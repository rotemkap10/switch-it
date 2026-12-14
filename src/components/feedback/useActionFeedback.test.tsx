import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const errorMock = vi.hoisted(() => vi.fn());

vi.mock("@/components/feedback/FeedbackProvider", () => ({
  useFeedback: () => ({ success: vi.fn(), error: errorMock }),
}));

import { useActionFeedback } from "@/components/feedback/useActionFeedback";

describe("useActionFeedback", () => {
  beforeEach(() => {
    errorMock.mockReset();
  });

  it("announces each failed attempt once, even when the error is the same", () => {
    const first = { error: "Offline", errorCode: "NETWORK" };
    const { rerender } = renderHook(
      ({ state }) => useActionFeedback(state, { toastErrors: true }),
      { initialProps: { state: first } },
    );
    rerender({ state: first });
    expect(errorMock).toHaveBeenCalledTimes(1);

    rerender({ state: { ...first } });
    expect(errorMock).toHaveBeenCalledTimes(2);
  });
});
