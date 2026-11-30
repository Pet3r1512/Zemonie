import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, authMock } = vi.hoisted(() => ({
  prismaMock: {
    category: { findFirst: vi.fn() },
    transaction: { create: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
    pendingTransaction: { create: vi.fn() },
    balance: { findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn() },
  },
  authMock: { api: { getSession: vi.fn() } },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/crypto", () => ({
  readAmount: vi.fn(async () => 100),
  writeAmount: vi.fn(async (value: number) => String(value)),
}));

import { transactionsRouter } from "./transactions";

const caller = () =>
  transactionsRouter.createCaller({
    req: new Request("http://localhost/api/trpc", { headers: { cookie: "session=test" } }),
    resHeaders: new Headers(),
    auth: authMock as never,
  } as never);

describe("transaction category authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.api.getSession.mockResolvedValue({ user: { id: "user-1" } });
  });

  it("rejects another user's category when creating a transaction", async () => {
    prismaMock.category.findFirst.mockResolvedValue(null);

    await expect(
      caller().addTransaction({ categoryId: 123, amount: 25, currency: "AUD" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect(prismaMock.category.findFirst).toHaveBeenCalledWith({
      where: { id: 123, OR: [{ userId: "user-1" }, { userId: null }] },
      select: { type: true },
    });
    expect(prismaMock.transaction.create).not.toHaveBeenCalled();
  });

  it("rejects another user's category when updating a transaction", async () => {
    prismaMock.transaction.findUnique.mockResolvedValue({
      id: "transaction-1",
      userId: "user-1",
      categoryId: 1,
      amount: "amount",
      category: { type: "EXPENSE" },
    });
    prismaMock.category.findFirst.mockResolvedValue(null);

    await expect(
      caller().updateTransaction({
        transactionId: "transaction-1",
        categoryId: 123,
        amount: 25,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    expect(prismaMock.transaction.update).not.toHaveBeenCalled();
  });
});
