import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, transactionMock } = vi.hoisted(() => ({
  prismaMock: {
    pendingBudget: { findMany: vi.fn(), updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
  transactionMock: {
    budget: { create: vi.fn() },
    pendingBudget: { create: vi.fn(), updateMany: vi.fn() },
  },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));

import { processRecurringBudgets } from "./processRecurringBudgets";

describe("processRecurringBudgets", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const job = {
      id: "pending-budget-1",
      userId: "user-1",
      scheduledAt: new Date("2026-11-01T00:00:00.000Z"),
      budget: {
        id: "budget-1",
        userId: "user-1",
        categoryId: 4,
        name: "Monthly food",
        amount: "500",
        currency: "AUD",
        duration: "MONTH_1",
        parentBudgetId: null,
      },
    };
    prismaMock.pendingBudget.findMany.mockResolvedValue([job]);
    prismaMock.pendingBudget.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.$transaction.mockImplementation(async (callback) => callback(transactionMock));
    transactionMock.budget.create.mockResolvedValue({ id: "budget-2" });
    transactionMock.pendingBudget.create.mockResolvedValue({});
    transactionMock.pendingBudget.updateMany.mockResolvedValue({ count: 1 });
  });

  it("recovers stale processing jobs and atomically schedules the next budget", async () => {
    await expect(processRecurringBudgets()).resolves.toEqual({ processed: 1 });

    const { where } = prismaMock.pendingBudget.findMany.mock.calls[0][0];
    const leaseToken = prismaMock.pendingBudget.updateMany.mock.calls[0][0].data.leaseToken;
    expect(where.OR).toContainEqual({ status: "PROCESSING", processingAt: null });
    expect(where.OR).toContainEqual(
      expect.objectContaining({
        status: "PROCESSING",
        processingAt: { lte: expect.any(Date) },
      }),
    );
    expect(transactionMock.pendingBudget.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user-1",
        budgetId: "budget-2",
        scheduledAt: new Date(2026, 11, 1),
      }),
    });
    expect(transactionMock.pendingBudget.updateMany).toHaveBeenCalledWith({
      where: { id: "pending-budget-1", status: "PROCESSING", leaseToken },
      data: expect.objectContaining({
        status: "COMPLETED",
        processingAt: null,
        leaseToken: null,
      }),
    });
    expect(leaseToken).toEqual(expect.any(String));
  });

  it("does not complete a job after another worker replaces its lease", async () => {
    transactionMock.pendingBudget.updateMany.mockResolvedValue({ count: 0 });
    prismaMock.pendingBudget.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(processRecurringBudgets()).resolves.toEqual({ processed: 0 });

    const leaseToken = prismaMock.pendingBudget.updateMany.mock.calls[0][0].data.leaseToken;
    expect(transactionMock.pendingBudget.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pending-budget-1", status: "PROCESSING", leaseToken },
      }),
    );
    expect(prismaMock.pendingBudget.updateMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { id: "pending-budget-1", status: "PROCESSING", leaseToken },
        data: expect.objectContaining({ status: "FAILED", leaseToken: null }),
      }),
    );
  });

  it("does not process a job claimed by an overlapping cron invocation", async () => {
    prismaMock.pendingBudget.updateMany.mockResolvedValue({ count: 0 });

    await expect(processRecurringBudgets()).resolves.toEqual({ processed: 0 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });
});
