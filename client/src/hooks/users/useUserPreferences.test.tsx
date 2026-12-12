import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useUserPreferences from "./useUserPreferences";

const { getUserPreferences } = vi.hoisted(() => ({
  getUserPreferences: vi.fn(),
}));

vi.mock("@/api/users/getUserPreferences", () => ({
  default: getUserPreferences,
}));

describe("useUserPreferences", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(() => {
    queryClient.clear();
  });

  const renderPreferencesQuery = () =>
    renderHook(() => useUserPreferences(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

  it("loads user preferences and stores them in the cache", async () => {
    const preferences = {
      preferences: { currency: "USD", avatar: "avatar-1", theme: "dark" },
    };
    getUserPreferences.mockResolvedValue(preferences);

    const { result } = renderPreferencesQuery();

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data).toEqual(preferences));

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isError).toBe(false);
    expect(getUserPreferences).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(["preferences"])).toEqual(preferences);
  });

  it("exposes an error when the preferences request fails", async () => {
    getUserPreferences.mockRejectedValue(new Error("Preferences request failed"));

    const { result } = renderPreferencesQuery();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
  });

  it("refetches preferences when their cache is invalidated", async () => {
    getUserPreferences
      .mockResolvedValueOnce({ preferences: { currency: "USD" } })
      .mockResolvedValueOnce({ preferences: { currency: "VND" } });

    const { result } = renderPreferencesQuery();
    await waitFor(() => expect(result.current.data).toEqual({ preferences: { currency: "USD" } }));

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["preferences"] });
    });

    await waitFor(() => expect(result.current.data).toEqual({ preferences: { currency: "VND" } }));
    expect(getUserPreferences).toHaveBeenCalledTimes(2);
  });
});
