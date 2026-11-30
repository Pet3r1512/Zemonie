import { beforeEach, describe, expect, it, vi } from "vitest";

const { findMany, getSession } = vi.hoisted(() => ({
  findMany: vi.fn(),
  getSession: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  default: {
    transaction: { findMany },
  },
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession } },
}));

vi.mock("@/lib/crypto", () => ({
  readAmount: vi.fn(async (amount: string | number) => Number(amount)),
}));

import { analyticsRouter } from "./analytics";

const caller = analyticsRouter.createCaller({
  req: new Request("http://localhost/api/trpc"),
  resHeaders: new Headers(),
  auth: { api: { getSession } } as never,
});

beforeEach(() => {
  getSession.mockResolvedValue({ user: { id: "user-1" } });
  findMany.mockReset();
});

describe("getIncomeCategorySummary", () => {
  it("groups income by category and decrypts each amount", async () => {
    findMany.mockResolvedValue([
      { categoryId: 1, amount: "1000" },
      { categoryId: 1, amount: "250" },
      { categoryId: 3, amount: "500" },
      { categoryId: null, amount: "10" },
    ]);

    await expect(
      caller.getIncomeCategorySummary({ month: 2, year: 2026, timeZone: "UTC" }),
    ).resolves.toEqual({
      incomeCategorySummary: [
        { categoryId: 1, _sum: { amount: 1250 } },
        { categoryId: 3, _sum: { amount: 500 } },
      ],
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: "user-1",
          category: { type: "INCOME" },
        }),
      }),
    );
  });

  it("returns an empty summary when the user has no income", async () => {
    findMany.mockResolvedValue([]);

    await expect(
      caller.getIncomeCategorySummary({ month: 2, year: 2026, timeZone: "UTC" }),
    ).resolves.toEqual({ incomeCategorySummary: [] });
  });
});
