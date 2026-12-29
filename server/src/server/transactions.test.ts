import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  prismaMock,
  authMock,
  lockUserBalanceUpdatesMock,
  readDescriptionMock,
  writeDescriptionMock,
} = vi.hoisted(() => ({
  prismaMock: {
    category: { findFirst: vi.fn() },
    transaction: {
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    pendingTransaction: { create: vi.fn() },
    balance: { findUnique: vi.fn(), upsert: vi.fn(), update: vi.fn() },
    $transaction: vi.fn(),
  },
  authMock: { api: { getSession: vi.fn() } },
  lockUserBalanceUpdatesMock: vi.fn(),
  readDescriptionMock: vi.fn(async (value: string | null) => value),
  writeDescriptionMock: vi.fn(async (value: string | undefined) => value),
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/crypto", () => ({
  readAmount: vi.fn(async () => 100),
  writeAmount: vi.fn(async (value: number) => String(value)),
  readDescription: readDescriptionMock,
  writeDescription: writeDescriptionMock,
}));
vi.mock("@/lib/lockUserBalanceUpdates", () => ({
  default: lockUserBalanceUpdatesMock,
}));

import { transactionsRouter } from "./transactions";

const caller = () =>
  transactionsRouter.createCaller({
    req: new Request("http://localhost/api/trpc", { headers: { cookie: "session=test" } }),
    resHeaders: new Headers(),
    auth: authMock as never,
  } as never);

describe("transactionsRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.api.getSession.mockResolvedValue({ user: { id: "user-1" } });
    prismaMock.$transaction.mockImplementation(async (callback) => callback(prismaMock));

    readDescriptionMock.mockImplementation(async (value: string | null) => value);
    writeDescriptionMock.mockImplementation(async (value: string | undefined) => value);
  });

  it("encrypts a created transaction and returns plaintext", async () => {
    writeDescriptionMock.mockResolvedValue("stored-ciphertext");
    readDescriptionMock.mockResolvedValue("coffee");

    prismaMock.category.findFirst.mockResolvedValue({ type: "EXPENSE" });
    prismaMock.transaction.create.mockResolvedValue({
      id: "transaction-2",
      description: "stored-ciphertext",
    });

    prismaMock.balance.findUnique.mockResolvedValue({ amount: "balance" });
    prismaMock.balance.upsert.mockResolvedValue({ amount: "updated-balance" });

    const result = await caller().addTransaction({
      categoryId: 3,
      amount: 25,
      currency: "AUD",
      description: "coffee",
    });

    expect(writeDescriptionMock).toHaveBeenCalledWith("coffee");
    expect(prismaMock.transaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        description: "stored-ciphertext",
      }),
    });
    expect(readDescriptionMock).toHaveBeenCalledWith("stored-ciphertext");
    expect(result.newTransaction.description).toBe("coffee");
  });

  it("encrypts an updated transaction and returns plaintext", async () => {
    writeDescriptionMock.mockResolvedValue("new-ciphertext");
    readDescriptionMock.mockResolvedValue("after");

    prismaMock.transaction.findUnique.mockResolvedValue({
      id: "transaction-1",
      userId: "user-1",
      categoryId: 1,
      amount: "amount",
      description: "old-description",
      category: {
        type: "EXPENSE",
      },
    });

    prismaMock.category.findFirst.mockResolvedValue({ type: "EXPENSE" });
    prismaMock.transaction.update.mockResolvedValue({
      id: "transaction-1",
      description: "new-ciphertext",
    });
    prismaMock.balance.findUnique.mockResolvedValue({ amount: "balance" });
    prismaMock.balance.update.mockResolvedValue({});

    const result = await caller().updateTransaction({
      transactionId: "transaction-1",
      categoryId: 1,
      amount: 50,
      description: "after",
    });

    expect(writeDescriptionMock).toHaveBeenCalledWith("after");
    expect(prismaMock.transaction.update).toHaveBeenCalledWith({
      where: {
        id: "transaction-1",
      },
      data: expect.objectContaining({
        description: "new-ciphertext",
      }),
    });
    expect(readDescriptionMock).toHaveBeenCalledWith("new-ciphertext");
    expect(result.updatedTransaction.description).toBe("after");
  });

  it("preserves an existing description when the update omits it", async () => {
    readDescriptionMock.mockResolvedValue("before");

    prismaMock.transaction.findUnique.mockResolvedValue({
      id: "transaction-1",
      userId: "user-1",
      categoryId: 1,
      amount: "amount",
      description: "old-ciphertext",
      category: {
        type: "EXPENSE",
      },
    });

    prismaMock.category.findFirst.mockResolvedValue({ type: "EXPENSE" });
    prismaMock.transaction.update.mockResolvedValue({
      id: "transaction-1",
      description: "old-ciphertext",
    });
    prismaMock.balance.findUnique.mockResolvedValue({ amount: "balance" });
    prismaMock.balance.update.mockResolvedValue({});

    const result = await caller().updateTransaction({
      transactionId: "transaction-1",
      categoryId: 1,
      amount: 50,
    });

    expect(writeDescriptionMock).toHaveBeenCalledWith(undefined);
    expect(prismaMock.transaction.update).toHaveBeenCalledWith({
      where: {
        id: "transaction-1",
      },
      data: expect.objectContaining({
        description: undefined,
      }),
    });
    expect(readDescriptionMock).toHaveBeenCalledWith("old-ciphertext");
    expect(result.updatedTransaction.description).toBe("before");
  });

  it("encrypts an empty transaction description", async () => {
    writeDescriptionMock.mockImplementation(async (value) =>
      value === undefined ? undefined : `encrypted:${value}`,
    );

    prismaMock.category.findFirst.mockResolvedValue({ type: "EXPENSE" });
    prismaMock.transaction.create.mockResolvedValue({
      id: "transaction-2",
      description: "stored-ciphertext",
    });

    prismaMock.balance.findUnique.mockResolvedValue({ amount: "balance" });
    prismaMock.balance.upsert.mockResolvedValue({ amount: "updated-balance" });

    await caller().addTransaction({
      categoryId: 2,
      amount: 15,
      currency: "AUD",
      description: "",
    });

    expect(writeDescriptionMock).toHaveBeenCalledWith("");
    expect(prismaMock.transaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        description: "encrypted:",
      }),
    });
  });

  it("accepts a description with exactly 100 characters", async () => {
    const description = "a".repeat(100);

    prismaMock.category.findFirst.mockResolvedValue({ type: "EXPENSE" });
    prismaMock.transaction.create.mockResolvedValue({
      id: "transaction-2",
      description,
    });
    prismaMock.balance.findUnique.mockResolvedValue({ amount: "balance" });
    prismaMock.balance.upsert.mockResolvedValue({ amount: "updated-balance" });

    await caller().addTransaction({
      categoryId: 3,
      amount: 25,
      currency: "AUD",
      description,
    });

    expect(writeDescriptionMock).toHaveBeenCalledWith(description);
    expect(prismaMock.transaction.create).toHaveBeenCalledTimes(1);
  });

  it("rejects descriptions longer than 100 characters", async () => {
    await expect(
      caller().addTransaction({
        amount: 50,
        description: "a".repeat(101),
      }),
    ).rejects.toThrow();

    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(prismaMock.transaction.create).not.toHaveBeenCalled();
  });

  it("rejects when a transaction description cannot be decrypted", async () => {
    prismaMock.transaction.findMany.mockResolvedValue([
      {
        id: "transaction-1",
        userId: "user-1",
        categoryId: 1,
        amount: "encrypted-amount",
        description: "corrupt-ciphertext",
        parentTransactionId: null,
        createdAt: new Date("2026-12-01T00:00:00.000Z"),
      },
    ]);
    prismaMock.transaction.count.mockResolvedValue(1);
    readDescriptionMock.mockRejectedValue(new Error("Decryption failed"));

    await expect(caller().getTransactions({ page: 1 })).rejects.toThrow("Decryption failed");
    expect(readDescriptionMock).toHaveBeenCalledWith("corrupt-ciphertext");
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

  it("rejects editing an opening balance transaction", async () => {
    prismaMock.transaction.findUnique.mockResolvedValue({
      id: "transaction-1",
      userId: "user-1",
      categoryId: null,
      amount: "amount",
      type: "OPENING_BALANCE",
      category: null,
    });

    await expect(
      caller().updateTransaction({
        transactionId: "transaction-1",
        amount: 50,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    expect(prismaMock.transaction.update).not.toHaveBeenCalled();
    expect(prismaMock.balance.update).not.toHaveBeenCalled();
  });

  it("locks the user's balance before adding a transaction", async () => {
    prismaMock.category.findFirst.mockResolvedValue({ type: "EXPENSE" });
    prismaMock.transaction.create.mockResolvedValue({ id: "transaction-2" });
    prismaMock.balance.findUnique.mockResolvedValue({ amount: "balance" });
    prismaMock.balance.upsert.mockResolvedValue({ amount: "updated-balance" });

    await caller().addTransaction({ categoryId: 3, amount: 25, currency: "AUD" });

    expect(lockUserBalanceUpdatesMock).toHaveBeenCalledWith(prismaMock, "user-1");
    expect(lockUserBalanceUpdatesMock.mock.invocationCallOrder[0]).toBeLessThan(
      prismaMock.balance.findUnique.mock.invocationCallOrder[0],
    );
  });

  it("locks the user's balance before reading a transaction to update", async () => {
    prismaMock.transaction.findUnique.mockResolvedValue({
      id: "transaction-1",
      userId: "user-1",
      categoryId: 1,
      amount: "amount",
      category: { type: "EXPENSE" },
    });
    prismaMock.category.findFirst.mockResolvedValue({ type: "EXPENSE" });
    prismaMock.transaction.update.mockResolvedValue({ id: "transaction-1" });
    prismaMock.balance.findUnique.mockResolvedValue({ amount: "balance" });
    prismaMock.balance.update.mockResolvedValue({});

    await caller().updateTransaction({
      transactionId: "transaction-1",
      categoryId: 1,
      amount: 50,
    });

    expect(lockUserBalanceUpdatesMock).toHaveBeenCalledWith(prismaMock, "user-1");
    expect(lockUserBalanceUpdatesMock.mock.invocationCallOrder[0]).toBeLessThan(
      prismaMock.transaction.findUnique.mock.invocationCallOrder[0],
    );
    expect(lockUserBalanceUpdatesMock.mock.invocationCallOrder[0]).toBeLessThan(
      prismaMock.balance.findUnique.mock.invocationCallOrder[0],
    );
  });

  it("decrypts transaction descriptions in list responses and preserves null", async () => {
    readDescriptionMock.mockImplementation(async (value) => {
      return value === "cipher-coffee" ? "coffee" : value;
    });
    prismaMock.transaction.findMany.mockResolvedValue([
      {
        id: "transaction-1",
        userId: "user-1",
        categoryId: 1,
        amount: "encrypted-amount",
        currency: "AUD",
        description: "cipher-coffee",
        parentTransactionId: null,
        createdAt: new Date("2026-12-01T00:00:00.000Z"),
      },
      {
        id: "transaction-2",
        userId: "user-1",
        categoryId: 1,
        amount: "encrypted-amount",
        currency: "AUD",
        description: null,
        parentTransactionId: null,
        createdAt: new Date("2026-11-30T00:00:00.000Z"),
      },
    ]);
    prismaMock.transaction.count.mockResolvedValue(2);

    const result = await caller().getTransactions({ page: 1 });

    expect(readDescriptionMock).toHaveBeenNthCalledWith(1, "cipher-coffee");
    expect(readDescriptionMock).toHaveBeenNthCalledWith(2, null);
    expect(result.transactions.map((tx) => tx.description)).toEqual(["coffee", null]);
  });

  it("decrypts descriptions in latest income and expense responses", async () => {
    readDescriptionMock.mockImplementation(async (value) =>
      value === "cipher-salary" ? "Salary" : "Dinner",
    );

    prismaMock.transaction.findMany.mockImplementation(async ({ where }) =>
      where.category.type === "INCOME"
        ? [{ id: "income-1", amount: "encrypted", description: "cipher-salary" }]
        : [{ id: "expense-1", amount: "encrypted", description: "cipher-dinner" }],
    );

    const result = await caller().getLatestIncomeAndExpenses();

    expect(result.latestExpense?.description).toBe("Dinner");
    expect(result.latestIncome?.description).toBe("Salary");
    expect(readDescriptionMock).toHaveBeenNthCalledWith(1, "cipher-salary");
    expect(readDescriptionMock).toHaveBeenNthCalledWith(2, "cipher-dinner");
  });
});
