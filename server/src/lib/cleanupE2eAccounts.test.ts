import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, transactionMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
  transactionMock: {
    transaction: { findMany: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
    budget: { findMany: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
    pendingTransaction: { deleteMany: vi.fn() },
    pendingBudget: { deleteMany: vi.fn() },
    category: { deleteMany: vi.fn() },
    card: { deleteMany: vi.fn() },
    user: { delete: vi.fn() },
  },
}));

vi.mock("./prisma", () => ({ default: prismaMock }));

import { cleanupE2eAccounts } from "./cleanupE2eAccounts";

describe("cleanupE2eAccounts", () => {
  const originalCleanupFlag = process.env.E2E_CLEANUP_ENABLED;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.E2E_CLEANUP_ENABLED = "true";
    prismaMock.$transaction.mockImplementation(async (callback) => callback(transactionMock));
    prismaMock.user.findMany.mockResolvedValue([]);
    transactionMock.transaction.findMany.mockResolvedValue([]);
    transactionMock.budget.findMany.mockResolvedValue([]);
    transactionMock.pendingTransaction.deleteMany.mockResolvedValue({ count: 0 });
    transactionMock.pendingBudget.deleteMany.mockResolvedValue({ count: 0 });
    transactionMock.category.deleteMany.mockResolvedValue({ count: 0 });
    transactionMock.card.deleteMany.mockResolvedValue({ count: 0 });
    transactionMock.user.delete.mockResolvedValue({});
  });

  afterEach(() => {
    if (originalCleanupFlag === undefined) {
      delete process.env.E2E_CLEANUP_ENABLED;
    } else {
      process.env.E2E_CLEANUP_ENABLED = originalCleanupFlag;
    }
  });

  it("requires explicit opt-in before querying or deleting accounts", async () => {
    delete process.env.E2E_CLEANUP_ENABLED;

    await expect(cleanupE2eAccounts()).rejects.toThrow("E2E account cleanup is disabled");
    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });

  it("selects only E2E example.com accounts and removes their related records", async () => {
    prismaMock.user.findMany.mockResolvedValue([{ id: "e2e-user" }]);
    transactionMock.transaction.findMany.mockResolvedValue([{ id: "e2e-transaction" }]);
    transactionMock.budget.findMany.mockResolvedValue([{ id: "e2e-budget" }]);

    await expect(cleanupE2eAccounts()).resolves.toBe(1);

    expect(prismaMock.user.findMany).toHaveBeenCalledWith({
      where: { email: { startsWith: "e2e-", endsWith: "@example.com" } },
      select: { id: true },
    });
    expect(transactionMock.pendingTransaction.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [{ userId: "e2e-user" }, { transactionId: { in: ["e2e-transaction"] } }],
      },
    });
    expect(transactionMock.pendingBudget.deleteMany).toHaveBeenCalledWith({
      where: { OR: [{ userId: "e2e-user" }, { budgetId: { in: ["e2e-budget"] } }] },
    });
    expect(transactionMock.transaction.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["e2e-transaction"] } },
    });
    expect(transactionMock.budget.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["e2e-budget"] } },
    });
    expect(transactionMock.category.deleteMany).toHaveBeenCalledWith({
      where: { userId: "e2e-user" },
    });
    expect(transactionMock.card.deleteMany).toHaveBeenCalledWith({
      where: { userId: "e2e-user" },
    });
    expect(transactionMock.user.delete).toHaveBeenCalledWith({ where: { id: "e2e-user" } });
    expect(transactionMock.card.deleteMany.mock.invocationCallOrder[0]).toBeLessThan(
      transactionMock.user.delete.mock.invocationCallOrder[0],
    );
  });
});
