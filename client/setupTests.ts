import "@testing-library/jest-dom";
import { vi } from "vitest";
import en from "./src/locales/en.json";

vi.mock("react-i18next", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-i18next")>();
  const get = (obj: Record<string, unknown>, path: string): unknown =>
    path
      .split(".")
      .reduce(
        (acc, key) =>
          acc && typeof acc === "object" ? (acc as Record<string, unknown>)[key] : undefined,
        obj,
      );
  const t = (key: string): string => (get(en, key) as string) ?? key;
  return {
    ...actual,
    useTranslation: () => ({ t, i18n: { language: "en", changeLanguage: vi.fn() } }),
    Trans: ({ children }: { children: unknown }) => children,
  };
});

if (typeof ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

if (typeof window.matchMedia === "undefined") {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia,
  });
}
