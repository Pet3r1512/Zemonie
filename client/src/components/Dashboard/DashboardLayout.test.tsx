import type { ReactNode } from "react";
import checkUserSetup from "@/api/users/checkUserSetup";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashboardLayout from "./DashboardLayout";

vi.mock("@/api/users/checkUserSetup", () => ({ default: vi.fn() }));
vi.mock("@/api/categories/getGlobalCategories", () => ({ default: vi.fn() }));
vi.mock("@/lib/auth-client", () => ({
  authClient: {
    useSession: () => ({ data: { user: { id: "user-1", name: "Test User" } }, isPending: false }),
  },
}));
vi.mock("@/hooks/users/useUserPreferences", () => ({
  default: () => ({ isLoading: true }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));
vi.mock("../Layout/LoadingScreen", () => ({ default: () => null }));
vi.mock("../ui/app-sidebar", () => ({ AppSidebar: () => null }));
vi.mock("../ui/sidebar", () => ({
  SidebarProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  SidebarTrigger: () => null,
}));
vi.mock("./Setup/AccountSetupForm", () => ({ default: () => null }));
vi.mock("./Setup/AvatarSprites", () => ({ default: () => null }));

describe("DashboardLayout setup status", () => {
  const setupKey = "isSetupDone";
  const setupCheck = vi.mocked(checkUserSetup);
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient();
    setupCheck.mockReset();
    sessionStorage.setItem("globalCategories", "[]");
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    sessionStorage.clear();
  });

  const renderDashboard = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <DashboardLayout>
          <p>Dashboard content</p>
        </DashboardLayout>
      </QueryClientProvider>,
    );

  it("does not restore the setup flag when a response arrives after the query cache is cleared", async () => {
    let completeCheck!: (status: { isSetupDone: boolean }) => void;
    const pendingCheck = new Promise<{ isSetupDone: boolean }>((resolve) => {
      completeCheck = resolve;
    });
    setupCheck.mockReturnValue(pendingCheck);
    const { unmount } = renderDashboard();

    expect(setupCheck).toHaveBeenCalledOnce();
    const signal = setupCheck.mock.calls[0][0];
    expect(signal?.aborted).toBe(false);

    act(() => queryClient.clear());
    expect(signal?.aborted).toBe(true);
    unmount();

    // Model a request that still returns a result after cancellation.
    await act(async () => {
      completeCheck({ isSetupDone: true });
      await pendingCheck;
    });

    expect(sessionStorage.getItem(setupKey)).toBeNull();
  });

  it.each([
    { isSetupDone: true, expectedFlag: "true" },
    { isSetupDone: false, expectedFlag: null },
  ])("caches a live setup result of $isSetupDone", async ({ isSetupDone, expectedFlag }) => {
    if (!isSetupDone) sessionStorage.setItem(setupKey, "true");
    setupCheck.mockResolvedValue({ isSetupDone });

    renderDashboard();

    await waitFor(() => expect(sessionStorage.getItem(setupKey)).toBe(expectedFlag));
  });
});
