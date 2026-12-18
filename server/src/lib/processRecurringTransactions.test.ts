import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  prismaMock,
  transactionMock,
  lockUserBalanceUpdatesMock,
  readDescriptionMock,
  writeDescriptionMock,
} = vi.hoisted(() => ({
  prismaMock: {
    pendingTransaction: { findMany: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
  transactionMock: {
    transaction: { create: vi.fn() },
    balance: { findUnique: vi.fn(), upsert: vi.fn() },
    pendingTransaction: { create: vi.fn(), updateMany: vi.fn() },
  },
  lockUserBalanceUpdatesMock: vi.fn(),
  readDescriptionMock: vi.fn(),
  writeDescriptionMock: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/lockUserBalanceUpdates", () => ({
  default: lockUserBalanceUpdatesMock,
}));
vi.mock("@/lib/crypto", () => ({
  readAmount: vi.fn(async (amount: string) => (amount === "balance" ? 100 : 25)),
  writeAmount: vi.fn(async (amount: number) => String(amount)),
  readDescription: readDescriptionMock,
  writeDescription: writeDescriptionMock,
}));

import { processRecurringTransactions } from "./processRecurringTransactions";

function createRecurringJob(description: string | null = "stored-ciphertext") {
  return {
    id: "pending-1",
    userId: "user-1",
    scheduledAt: new Date("2026-11-01T00:00:00.000Z"),
    transaction: {
      id: "transaction-1",
      userId: "user-1",
      categoryId: 3,
      amount: "encrypted-amount",
      currency: "AUD",
      description,
      recurringDay: 1,
      createdAt: new Date("2026-10-01T00:00:00.000Z"),
      parentTransactionId: null,
      category: { type: "EXPENSE" },
    },
  };
}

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
    prismaMock.pendingTransaction.findMany.mockResolvedValue([createRecurringJob()]);
    prismaMock.pendingTransaction.findMany.mockResolvedValue([job]);
    prismaMock.pendingTransaction.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.$transaction.mockImplementation(async (callback) => callback(transactionMock));
    transactionMock.transaction.create.mockResolvedValue({ id: "transaction-2" });
    transactionMock.balance.findUnique.mockResolvedValue({ amount: "balance" });
    transactionMock.balance.upsert.mockResolvedValue({});
    transactionMock.pendingTransaction.create.mockResolvedValue({});
    transactionMock.pendingTransaction.updateMany.mockResolvedValue({ count: 1 });
  });

  it("updates the balance atomically with a recurring expense", async () => {
    await expect(processRecurringTransactions()).resolves.toEqual({ processed: 1 });

    const { where } = prismaMock.pendingTransaction.findMany.mock.calls[0][0];
    const leaseToken = prismaMock.pendingTransaction.updateMany.mock.calls[0][0].data.leaseToken;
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
    expect(lockUserBalanceUpdatesMock).toHaveBeenCalledWith(transactionMock, "user-1");
    expect(lockUserBalanceUpdatesMock.mock.invocationCallOrder[0]).toBeLessThan(
      transactionMock.balance.findUnique.mock.invocationCallOrder[0],
    );
    expect(transactionMock.pendingTransaction.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pending-1", status: "PROCESSING", leaseToken },
        data: expect.objectContaining({
          status: "COMPLETED",
          processingAt: null,
          leaseToken: null,
        }),
      }),
    );
    expect(leaseToken).toEqual(expect.any(String));
  });

  it("rolls back processing when another worker replaces the lease", async () => {
    transactionMock.pendingTransaction.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.pendingTransaction.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(processRecurringTransactions()).resolves.toEqual({ processed: 0 });

    const leaseToken = prismaMock.pendingTransaction.updateMany.mock.calls[0][0].data.leaseToken;
    expect(transactionMock.pendingTransaction.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pending-1", status: "PROCESSING", leaseToken },
      }),
    );
    expect(prismaMock.pendingTransaction.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { id: "pending-1", status: "PROCESSING", leaseToken },
        data: expect.objectContaining({ status: "FAILED", leaseToken: null }),
      }),
    );
    expect(transactionMock.transaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ description: "Coffee" }),
    });
    expect(writeDescriptionMock).not.toHaveBeenCalled();
    expect(readDescriptionMock).not.toHaveBeenCalled();
  });

  it("skips a job another overlapping cron invocation already claimed", async () => {
    prismaMock.pendingTransaction.updateMany.mockResolvedValue({ count: 0 });

    await expect(processRecurringTransactions()).resolves.toEqual({ processed: 0 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("copies the stored description ciphertext without re-encrypting it", async () => {
    const ciphertext = "stored-description-ciphertext";
    prismaMock.pendingTransaction.findMany.mockResolvedValue([createRecurringJob(ciphertext)]);

    await expect(processRecurringTransactions()).resolves.toEqual({
      processed: 1,
    });

    expect(transactionMock.transaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        description: ciphertext,
      }),
    });
  });

  it("copies a null recurring description as null", async () => {
    prismaMock.pendingTransaction.findMany.mockResolvedValue([createRecurringJob(null)]);

    await expect(processRecurringTransactions()).resolves.toEqual({
      processed: 1,
    });

    expect(transactionMock.transaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        description: null,
      }),
    });
  });
});
