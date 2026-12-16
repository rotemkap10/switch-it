import { act, render, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ModeProvider,
  resetModeReadyCache,
  useMode,
} from "@/components/mode/ModeProvider";
import { modeStorageKey } from "@/lib/mode/constants";

const USER_ID = "11111111-1111-4111-8111-111111111111";

function ModeProbe() {
  const { ready, mode, setMode } = useMode();
  return (
    <div>
      <p data-testid="mode-state">
        {ready ? `ready:${mode ?? "none"}` : "waiting"}
      </p>
      <button type="button" onClick={() => setMode("leaver")}>
        leaver
      </button>
    </div>
  );
}

function tree() {
  return (
    <ModeProvider userId={USER_ID}>
      <ModeProbe />
    </ModeProvider>
  );
}

afterEach(() => {
  window.localStorage.clear();
  resetModeReadyCache();
  document.body.innerHTML = "";
});

describe("ModeProvider", () => {
  it("hydrates server HTML without a mismatch when a mode is stored", async () => {
    window.localStorage.setItem(modeStorageKey(USER_ID), "seeker");
    const container = document.createElement("div");
    container.innerHTML = renderToString(tree());
    document.body.appendChild(container);
    expect(container.textContent).toContain("waiting");

    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, tree(), { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(container.textContent).toContain("ready:seeker");
    act(() => root?.unmount());
  });

  it("is ready on the first client render after hydration", () => {
    window.localStorage.setItem(modeStorageKey(USER_ID), "leaver");
    render(tree());
    expect(screen.getByTestId("mode-state")).toHaveTextContent("ready:leaver");
  });

  it("follows setMode even when storage refuses the write", () => {
    const setItem = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("quota");
      });
    render(tree());
    expect(screen.getByTestId("mode-state")).toHaveTextContent("ready:none");

    act(() => screen.getByRole("button", { name: "leaver" }).click());

    expect(screen.getByTestId("mode-state")).toHaveTextContent("ready:leaver");
    setItem.mockRestore();
  });
});
