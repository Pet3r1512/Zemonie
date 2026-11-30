import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, transactionMock } = vi.hoisted(() => ({
  prismaMock: {
    pendingTransaction: { findMany: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
  transactionMock: {
    transaction: { create: vi.fn() },
    balance: { findUnique: vi.fn(), upsert: vi.fn() },
    pendingTransaction: { create: vi.fn(), update: vi.fn() },
  },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/crypto", () => ({
  readAmount: vi.fn(async (amount: string) => (amount === "balance" ? 100 : 25)),
  writeAmount: vi.fn(async (amount: number) => String(amount)),
}));

import { processRecurringTransactions } from "./processRecurringTransactions";

describe("processRecurringTransactions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const job = {
      id: "pending-1",
      userId: "user-1",
      scheduledAt: new Date("2026-11-01T00:00:00.000Z"),
      transaction: {
        id: "transaction-1",
        userId: "user-1",
        categoryId: 3,
        amount: "encrypted-amount",
        currency: "AUD",
        description: "Coffee",
        recurringDay: 1,
        createdAt: new Date("2026-10-01T00:00:00.000Z"),
        parentTransactionId: null,
        category: { type: "EXPENSE" },
      },
    };
    prismaMock.pendingTransaction.findMany.mockResolvedValue([job]);
    prismaMock.pendingTransaction.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.$transaction.mockImplementation(async (callback) => callback(transactionMock));
    transactionMock.transaction.create.mockResolvedValue({ id: "transaction-2" });
    transactionMock.balance.findUnique.mockResolvedValue({ amount: "balance" });
    transactionMock.balance.upsert.mockResolvedValue({});
    transactionMock.pendingTransaction.create.mockResolvedValue({});
    transactionMock.pendingTransaction.update.mockResolvedValue({});
  });

  it("updates the balance atomically with a recurring expense", async () => {
    await expect(processRecurringTransactions()).resolves.toEqual({ processed: 1 });

    const { where } = prismaMock.pendingTransaction.findMany.mock.calls[0][0];
    expect(where.OR).toContainEqual({ status: "PROCESSING", processingAt: null });
    expect(where.OR).toContainEqual(
      expect.objectContaining({
        status: "PROCESSING",
        processingAt: { lte: expect.any(Date) },
      }),
    );

    expect(transactionMock.balance.upsert).toHaveBeenCalledWith({
      where: { userId: "user-1" },
      update: { amount: "75" },
      create: { userId: "user-1", amount: "-25", currency: "AUD" },
    });
    expect(transactionMock.pendingTransaction.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pending-1" },
        data: expect.objectContaining({ status: "COMPLETED", processingAt: null }),
      }),
    );
  });

  it("skips a job another overlapping cron invocation already claimed", async () => {
    prismaMock.pendingTransaction.updateMany.mockResolvedValue({ count: 0 });

    await expect(processRecurringTransactions()).resolves.toEqual({ processed: 0 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });
});
