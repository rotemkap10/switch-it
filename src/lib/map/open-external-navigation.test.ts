import { afterEach, describe, expect, it, vi } from "vitest";

import { openExternalNavigationUrl } from "@/lib/map/navigation-urls";

describe("openExternalNavigationUrl", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function stubBrowserDisplay() {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  }

  function spyOnAnchorClicks() {
    const click = vi.fn();
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = createElement(tag);
      if (tag === "a") {
        Object.defineProperty(el, "click", { value: click });
      }
      return el;
    });
    return click;
  }

  it("opens one tab in a normal browser and cuts the opener", () => {
    const opened = { closed: false, opener: {} as unknown };
    const openSpy = vi.fn(() => opened);
    vi.stubGlobal("open", openSpy);
    stubBrowserDisplay();
    const click = spyOnAnchorClicks();

    openExternalNavigationUrl("https://www.google.com/maps/dir/?api=1&destination=32.0853%2C34.7818");

    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(openSpy).toHaveBeenCalledWith(
      "https://www.google.com/maps/dir/?api=1&destination=32.0853%2C34.7818",
      "_blank",
    );
    expect(opened.opener).toBeNull();
    expect(click).not.toHaveBeenCalled();
  });

  it("falls back to a link only when the popup is blocked", () => {
    const openSpy = vi.fn(() => null);
    vi.stubGlobal("open", openSpy);
    stubBrowserDisplay();
    const click = spyOnAnchorClicks();

    openExternalNavigationUrl("https://waze.com/ul?ll=32.085312%2C34.781812&navigate=yes");

    expect(openSpy).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it("uses window.open in a normal browser tab", () => {
    const openSpy = vi.fn(() => ({ closed: false }));
    vi.stubGlobal("open", openSpy);
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );

    openExternalNavigationUrl(
      "https://waze.com/ul?ll=32.085312%2C34.781812&navigate=yes&utm_source=switch_it",
    );

    expect(openSpy).toHaveBeenCalledWith(
      "https://waze.com/ul?ll=32.085312%2C34.781812&navigate=yes&utm_source=switch_it",
      "_blank",
    );
  });

  it("uses a blank-target anchor in standalone PWA display", () => {
    const openSpy = vi.fn();
    const click = vi.fn();
    vi.stubGlobal("open", openSpy);
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("display-mode: standalone"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    const createElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tag: string) => {
      const el = createElement(tag);
      if (tag === "a") {
        Object.defineProperty(el, "click", { value: click });
      }
      return el;
    });

    openExternalNavigationUrl(
      "https://maps.apple.com/?daddr=32.085312%2C34.781812&dirflg=d",
    );

    expect(openSpy).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
  });
});
