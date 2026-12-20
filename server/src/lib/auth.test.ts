import { describe, expect, it, vi } from "vitest";

const { betterAuthMock } = vi.hoisted(() => ({
  betterAuthMock: vi.fn(() => ({ api: { getSession: vi.fn() } })),
}));

vi.mock("better-auth/minimal", () => ({ betterAuth: betterAuthMock }));

describe("auth", () => {
  it("defers better-auth construction until first use", async () => {
    vi.resetModules();
    betterAuthMock.mockClear();

    const { auth } = await import("./auth");
    const { setPrismaConnectionString } = await import("./prisma");

    expect(betterAuthMock).not.toHaveBeenCalled();

    setPrismaConnectionString("postgresql://user:pass@localhost:5432/test");
    void auth.api;

    expect(betterAuthMock).toHaveBeenCalledTimes(1);
  });
});
