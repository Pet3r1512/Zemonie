import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLogout } from "./useLogOut";

const { logOutEmail, navigate, toastError } = vi.hoisted(() => ({
  logOutEmail: vi.fn(),
  navigate: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/api/users/auth/LogOutEmail", () => ({ default: logOutEmail }));
vi.mock("@tanstack/react-router", () => ({
  useRouter: () => ({ navigate }),
}));
vi.mock("sonner", () => ({
  toast: { error: toastError },
}));

describe("useLogout", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.resetAllMocks();
    sessionStorage.clear();
    queryClient = new QueryClient();
    queryClient.setQueryData(["auth", "session"], { user: { id: "user-1" } });
    queryClient.setQueryData(["auth", "accounts"], [{ id: "account-1" }]);
    queryClient.setQueryData(["balances", "getCurrentBalance"], { balance: 100 });
    queryClient.setQueryData(["transactions", "all"], { transactions: [] });
    queryClient.setQueryData(["preferences"], { preferences: { currency: "AUD" } });
    sessionStorage.setItem("isSetupDone", "true");
    sessionStorage.setItem("currency", "AUD");
    sessionStorage.setItem("globalCategories", "[]");
  });

  afterEach(() => {
    queryClient.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  const renderLogout = () =>
    renderHook(() => useLogout(), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

  it("clears all cached queries and user session storage after logout", async () => {
    logOutEmail.mockResolvedValue({ success: true });
    const { result } = renderLogout();

    await act(async () => {
      await result.current.logout();
    });

    expect(logOutEmail).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(["auth", "session"])).toBeUndefined();
    expect(queryClient.getQueryData(["auth", "accounts"])).toBeUndefined();
    expect(queryClient.getQueryData(["balances", "getCurrentBalance"])).toBeUndefined();
    expect(queryClient.getQueryData(["transactions", "all"])).toBeUndefined();
    expect(queryClient.getQueryData(["preferences"])).toBeUndefined();
    expect(sessionStorage.getItem("isSetupDone")).toBeNull();
    expect(sessionStorage.getItem("currency")).toBeNull();
    expect(sessionStorage.getItem("globalCategories")).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith({ to: "/auth/signin" });
  });

  it("waits for sign-out and clears user data before redirecting", async () => {
    let confirmSignOut!: () => void;
    logOutEmail.mockReturnValue(
      new Promise<void>((resolve) => {
        confirmSignOut = resolve;
      }),
    );
    sessionStorage.setItem("unrelated", "keep");
    navigate.mockImplementation(() => {
      expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
      expect(sessionStorage.getItem("isSetupDone")).toBeNull();
      expect(sessionStorage.getItem("currency")).toBeNull();
      expect(sessionStorage.getItem("globalCategories")).toBeNull();
      expect(sessionStorage.getItem("unrelated")).toBe("keep");
    });
    const { result } = renderLogout();

    await act(async () => {
      const logout = result.current.logout();

      expect(queryClient.getQueryData(["balances", "getCurrentBalance"])).toEqual({ balance: 100 });
      expect(sessionStorage.getItem("currency")).toBe("AUD");
      expect(navigate).not.toHaveBeenCalled();

      confirmSignOut();
      await logout;
    });

    expect(navigate).toHaveBeenCalledExactlyOnceWith({ to: "/auth/signin" });
  });

  it("keeps the user signed in and shows an error when the logout request fails", async () => {
    const error = new Error("Logout failed");
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    logOutEmail.mockRejectedValue(error);
    const { result } = renderLogout();

    await act(async () => {
      await result.current.logout();
    });

    expect(consoleError).toHaveBeenCalledWith("Logout API failed:", error);
    expect(toastError).toHaveBeenCalledWith("Failed to log out. Please try again.");
    expect(queryClient.getQueryData(["balances", "getCurrentBalance"])).toEqual({ balance: 100 });
    expect(queryClient.getQueryData(["auth", "session"])).toEqual({ user: { id: "user-1" } });
    expect(sessionStorage.getItem("isSetupDone")).toBe("true");
    expect(navigate).not.toHaveBeenCalled();
  });

  it("continues clearing storage and navigating when one storage key fails", async () => {
    logOutEmail.mockResolvedValue({ success: true });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    const originalRemoveItem = Storage.prototype.removeItem;
    const removeItem = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(function (
      this: Storage,
      key: string,
    ) {
      if (key === "isSetupDone") throw new Error("storage blocked");
      originalRemoveItem.call(this, key);
    });
    const { result } = renderLogout();

    await act(async () => {
      await result.current.logout();
    });

    expect(removeItem).toHaveBeenCalledTimes(3);
    expect(consoleError).toHaveBeenCalledWith(
      'Failed to clear session storage key "isSetupDone":',
      expect.any(Error),
    );
    expect(sessionStorage.getItem("isSetupDone")).toBe("true");
    expect(sessionStorage.getItem("currency")).toBeNull();
    expect(sessionStorage.getItem("globalCategories")).toBeNull();
    expect(queryClient.getQueryData(["balances", "getCurrentBalance"])).toBeUndefined();
    expect(toastError).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith({ to: "/auth/signin" });
  });
});
