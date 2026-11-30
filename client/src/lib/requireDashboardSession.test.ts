import { beforeEach, describe, expect, it, vi } from "vitest";

const { getSession, redirect } = vi.hoisted(() => ({
  getSession: vi.fn(),
  redirect: vi.fn((options: { to: string }) => ({ isRedirect: true, ...options })),
}));

vi.mock("@/lib/auth-client", () => ({ authClient: { getSession } }));
vi.mock("@tanstack/react-router", () => ({ redirect }));

import requireDashboardSession from "./requireDashboardSession";

describe("requireDashboardSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated visitors to sign in", async () => {
    getSession.mockResolvedValue({ data: { session: null } });

    await expect(requireDashboardSession()).rejects.toEqual({
      isRedirect: true,
      to: "/auth/signin",
    });
    expect(redirect).toHaveBeenCalledWith({ to: "/auth/signin" });
  });

  it("allows visitors with an active session", async () => {
    getSession.mockResolvedValue({ data: { session: { id: "session-1" } } });

    await expect(requireDashboardSession()).resolves.toBeUndefined();
    expect(redirect).not.toHaveBeenCalled();
  });
});
