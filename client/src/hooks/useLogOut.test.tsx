import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLogout } from "./useLogOut";

const { logOutEmail, navigate } = vi.hoisted(() => ({
  logOutEmail: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock("@/api/users/auth/LogOutEmail", () => ({ default: logOutEmail }));
vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ navigate }),
}));

describe("useLogout", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient();
    queryClient.setQueryData(["auth", "session"], { user: { id: "user-1" } });
    queryClient.setQueryData(["auth", "accounts"], [{ id: "account-1" }]);
  });

  afterEach(() => {
    queryClient.clear();
    vi.restoreAllMocks();
  });

  const renderLogout = () =>
    renderHook(() => useLogout(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

  it("removes the cached session and navigates to sign in after logout", async () => {
    logOutEmail.mockResolvedValue({ success: true });
    const { result } = renderLogout();

    await act(async () => {
      await result.current.logout();
    });

    expect(logOutEmail).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(["auth", "session"])).toBeUndefined();
    expect(queryClient.getQueryData(["auth", "accounts"])).toEqual([{ id: "account-1" }]);
    expect(navigate).toHaveBeenCalledWith({ to: "/auth/signin" });
  });

  it("still clears the session and navigates when the logout request fails", async () => {
    const error = new Error("Logout failed");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    logOutEmail.mockRejectedValue(error);
    const { result } = renderLogout();

    await act(async () => {
      await result.current.logout();
    });

    expect(consoleError).toHaveBeenCalledWith("Logout API failed:", error);
    expect(queryClient.getQueryData(["auth", "session"])).toBeUndefined();
    expect(navigate).toHaveBeenCalledWith({ to: "/auth/signin" });
  });
});
