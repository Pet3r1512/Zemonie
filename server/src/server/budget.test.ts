import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, authMock, readDescriptionMock } = vi.hoisted(() => ({
  prismaMock: {
    budget: {
      create: vi.fn(),
      findMany: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    pendingBudget: {
      create: vi.fn(),
      findFirst: vi.fn(),
      deleteMany: vi.fn(),
    },
    transaction: {
      findMany: vi.fn(),
    },
  },
  authMock: {
    api: { getSession: vi.fn() },
  },
  readDescriptionMock: vi.fn(async (value: string | null) => value),
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/auth", () => ({ auth: authMock }));
vi.mock("@/lib/crypto", () => ({
  readAmount: vi.fn(async (value: string) => Number(value)),
  writeAmount: vi.fn(async (value: number) => String(value)),
  readDescription: readDescriptionMock,
}));

import { budgetRouter } from "./budget";

const caller = () =>
  budgetRouter.createCaller({
    req: new Request("http://localhost/api/trpc", { headers: { cookie: "session=test" } }),
    resHeaders: new Headers(),
    auth: authMock as never,
  } as never);

describe("budget timezone handling", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    authMock.api.getSession.mockResolvedValue({ user: { id: "user-1" } });
    prismaMock.budget.create.mockImplementation(async ({ data }) => ({ id: "budget-1", ...data }));
    prismaMock.pendingBudget.create.mockResolvedValue({});
    prismaMock.budget.findUnique.mockResolvedValue({ id: "budget-1", isRecurring: false });
    prismaMock.budget.update.mockImplementation(async ({ data }) => ({ id: "budget-1", ...data }));
    prismaMock.pendingBudget.findFirst.mockResolvedValue(null);
    prismaMock.budget.findMany.mockResolvedValue([]);
    prismaMock.transaction.findMany.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  // 2026-12-01 08:00 in Sydney (AEDT, UTC+11) is 2026-11-30 21:00 UTC.
  // In UTC it is still November, which is the bug this guards against.
  const sydneyDec1Morning = new Date("2026-11-30T21:00:00.000Z");

  it("creates a December budget for a Sydney user at 8am on Dec 1", async () => {
    vi.setSystemTime(sydneyDec1Morning);

    await caller().createBudget({
      amount: 100,
      isRecurring: false,
      timeZone: "Australia/Sydney",
    });

    const { data } = prismaMock.budget.create.mock.calls[0][0];
    // Dec 1 00:00 Sydney
    expect(data.startDate).toEqual(new Date("2026-11-30T13:00:00.000Z"));
    // Last instant of Dec 31 Sydney
    expect(data.endDate).toEqual(new Date("2026-12-31T12:59:59.999Z"));
  });

  it("schedules the next recurring budget at the start of the next Sydney month", async () => {
    vi.setSystemTime(sydneyDec1Morning);

    await caller().createBudget({
      amount: 100,
      isRecurring: true,
      timeZone: "Australia/Sydney",
    });

    const { data } = prismaMock.pendingBudget.create.mock.calls[0][0];
    // Jan 1 2027 00:00 Sydney
    expect(data.scheduledAt).toEqual(new Date("2026-12-31T13:00:00.000Z"));
  });

  it("uses the same Sydney month when updating a budget to recurring", async () => {
    vi.setSystemTime(sydneyDec1Morning);

    await caller().updateBudget({
      id: "budget-1",
      amount: 100,
      isRecurring: true,
      timeZone: "Australia/Sydney",
    });

    const { data } = prismaMock.pendingBudget.create.mock.calls[0][0];
    expect(data.scheduledAt).toEqual(new Date("2026-12-31T13:00:00.000Z"));
  });

  it("falls back to UTC when no timezone is sent", async () => {
    vi.setSystemTime(sydneyDec1Morning);

    await caller().createBudget({ amount: 100, isRecurring: false });

    const { data } = prismaMock.budget.create.mock.calls[0][0];
    // Nov 30 21:00 UTC is still November in UTC
    expect(data.startDate).toEqual(new Date("2026-11-01T00:00:00.000Z"));
  });

  it("fetches transactions across each budget's date range", async () => {
    // Dec 15 in Los Angeles is Dec 16 in Sydney.
    vi.setSystemTime(new Date("2026-12-15T12:00:00.000Z"));

    const budget = {
      id: "budget-1",
      userId: "user-1",
      categoryId: 10,
      amount: "500",
      currency: "AUD",
      startDate: new Date("2026-11-30T13:00:00.000Z"),
      endDate: new Date("2026-12-31T12:59:59.999Z"),
    };
    const earlySydneyTransaction = {
      id: "tx-early",
      userId: "user-1",
      categoryId: 10,
      amount: "25",
      currency: "AUD",
      createdAt: new Date("2026-11-30T14:00:00.000Z"),
    };
    const decemberTransaction = {
      id: "tx-december",
      userId: "user-1",
      categoryId: 10,
      amount: "50",
      currency: "AUD",
      createdAt: new Date("2026-12-05T12:00:00.000Z"),
    };
    const allTransactions = [earlySydneyTransaction, decemberTransaction];

    type TransactionWhere =
      | { createdAt: { gte: Date; lt: Date } }
      | { OR: { createdAt: { gte: Date; lte: Date } }[] };

    prismaMock.budget.findMany.mockResolvedValue([budget]);
    prismaMock.transaction.findMany.mockImplementation(
      async ({ where }: { where: TransactionWhere }) => {
        if ("OR" in where) {
          return allTransactions.filter((transaction) =>
            where.OR.some(
              (range) =>
                transaction.createdAt >= range.createdAt.gte &&
                transaction.createdAt <= range.createdAt.lte,
            ),
          );
        }

        return allTransactions.filter(
          (transaction) =>
            transaction.createdAt >= where.createdAt.gte &&
            transaction.createdAt < where.createdAt.lt,
        );
      },
    );

    const result = await caller().getBudgets({ timeZone: "America/Los_Angeles" });

    // Los Angeles December starts at 08:00 UTC; the Sydney budget starts before it.
    expect(prismaMock.transaction.findMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        OR: [{ createdAt: { gte: budget.startDate, lte: budget.endDate } }],
      },
    });
    expect(prismaMock.transaction.findMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        createdAt: {
          gte: new Date("2026-12-01T08:00:00.000Z"),
          lt: new Date("2027-01-01T08:00:00.000Z"),
        },
      },
    });

    expect(result.transactions).toEqual([
      { ...earlySydneyTransaction, amount: 25 },
      { ...decemberTransaction, amount: 50 },
    ]);
    // The current-month aggregation is still based on the Los Angeles month.
    expect(result.budgets[0].spentAmount).toBe(50);
  });

  it("descrypts budget transaction descriptions and preserves null", async () => {
    readDescriptionMock.mockImplementation(async (value) =>
      value === "cipher-lunch" ? "Lunch" : value,
    );

    prismaMock.budget.findMany.mockResolvedValue([
      {
        id: "budget-1",
        userId: "user-1",
        amount: "500",
        currency: "AUD",
        startDate: new Date("2026-12-01T00:00:00.000Z"),
        endDate: new Date("2026-12-31T23:59:59.999Z"),
      },
    ]);

    prismaMock.transaction.findMany.mockResolvedValue([
      { id: "tx-1", categoryId: 10, amount: "25", description: "cipher-lunch" },
      { id: "tx-2", categoryId: 10, amount: "10", description: null },
    ]);

    const result = await caller().getBudgets({ timeZone: "UTC" });

    expect(readDescriptionMock).toHaveBeenCalledWith("cipher-lunch");
    expect(readDescriptionMock).toHaveBeenCalledWith(null);
    expect(result.transactions.map((tx) => tx.description)).toEqual(["Lunch", null]);
  });
});
