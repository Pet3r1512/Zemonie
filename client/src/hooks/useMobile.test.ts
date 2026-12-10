import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useIsMobile } from "./useMobile";

const MOBILE_BREAKPOINT = 1024;

let mediaQueryList: {
  matches: boolean;
  media: string;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
};
let matchMedia: ReturnType<typeof vi.fn>;

function setWindowWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
}

describe("useIsMobile", () => {
  beforeEach(() => {
    mediaQueryList = {
      matches: false,
      media: "",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    matchMedia = vi.fn(() => mediaQueryList);
    vi.stubGlobal("matchMedia", matchMedia);
    setWindowWidth(1280);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    setWindowWidth(1024);
  });

  it("returns false on desktop widths", () => {
    const { result } = renderHook(() => useIsMobile());

    expect(result.current).toBe(false);
  });

  it("returns true on mobile widths", () => {
    setWindowWidth(500);

    const { result } = renderHook(() => useIsMobile());

    expect(result.current).toBe(true);
  });

  it.each([
    [MOBILE_BREAKPOINT - 1, true],
    [MOBILE_BREAKPOINT, false],
  ])("returns %s for a %ipx viewport", (width, expected) => {
    setWindowWidth(width);

    const { result } = renderHook(() => useIsMobile());

    expect(result.current).toBe(expected);
  });

  it("updates when the media query changes", () => {
    const { result } = renderHook(() => useIsMobile());
    const listener = mediaQueryList.addEventListener.mock.calls[0]?.[1] as () => void;

    setWindowWidth(500);
    act(() => listener());

    expect(result.current).toBe(true);
  });

  it("removes the media query listener on unmount", () => {
    const { unmount } = renderHook(() => useIsMobile());
    const listener = mediaQueryList.addEventListener.mock.calls[0]?.[1];

    unmount();

    expect(mediaQueryList.removeEventListener).toHaveBeenCalledWith("change", listener);
  });

  it("builds the expected media query", () => {
    renderHook(() => useIsMobile());

    expect(matchMedia).toHaveBeenCalledWith(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
  });
});
