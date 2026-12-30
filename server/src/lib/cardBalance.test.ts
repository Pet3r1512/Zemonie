import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, readAmountMock, lockMock } = vi.hoisted(() => ({
  prismaMock: {
    card: { findFirst: vi.fn() },
    transaction: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
  readAmountMock: vi.fn(),
  lockMock: vi.fn(),
}));

vi.mock("./prisma", () => ({ default: prismaMock }));
vi.mock("./crypto", () => ({ readAmount: readAmountMock }));
vi.mock("./lockUserBalanceUpdates", () => ({
  default: lockMock,
}));

import { calculateCardBalance } from "./cardBalance";

describe("calculateCardBalance", () => {
  const userId = "user-1";
  const cardId = "card-1";
  const currency = "AUD";

  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation(async (callback) => callback(prismaMock as never));
    lockMock.mockResolvedValue(undefined);
    readAmountMock.mockImplementation((stored: string) => Number(stored));
  });

  it("locks the user before reading card and transactions", async () => {
    prismaMock.card.findFirst.mockResolvedValue({ id: cardId });
    prismaMock.transaction.findMany.mockResolvedValue([]);

    await calculateCardBalance(prismaMock as never, cardId, userId);

    expect(lockMock).toHaveBeenCalledWith(prismaMock, userId);
    expect(lockMock.mock.invocationCallOrder[0]).toBeLessThan(
      prismaMock.card.findFirst.mock.invocationCallOrder[0],
    );
    expect(lockMock.mock.invocationCallOrder[0]).toBeLessThan(
      prismaMock.transaction.findMany.mock.invocationCallOrder[0],
    );
  });

  it("throws NOT_FOUND when card does not exist", async () => {
    prismaMock.card.findFirst.mockResolvedValue(null);

    await expect(calculateCardBalance(prismaMock as never, cardId, userId)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("returns empty balances when there are no transactions", async () => {
    prismaMock.card.findFirst.mockResolvedValue({ id: cardId });
    prismaMock.transaction.findMany.mockResolvedValue([]);

    const result = await calculateCardBalance(prismaMock as never, cardId, userId);

    expect(result).toEqual({ balances: [] });
  });

  it("calculates single-currency balance from opening balance, income, expense, and transfers", async () => {
    prismaMock.card.findFirst.mockResolvedValue({ id: cardId });
    prismaMock.transaction.findMany.mockResolvedValue([
      {
        id: "tx-1",
        userId,
        cardId,
        currency: "AUD",
        type: "OPENING_BALANCE",
        amount: "100",
        category: null,
        transferType: null,
      },
      {
        id: "tx-2",
        userId,
        cardId,
        currency: "AUD",
        type: "STANDARD",
        amount: "50",
        category: { type: "INCOME" },
        transferType: null,
      },
      {
        id: "tx-3",
        userId,
        cardId,
        currency: "AUD",
        type: "STANDARD",
        amount: "20",
        category: { type: "EXPENSE" },
        transferType: null,
      },
      {
        id: "tx-4",
        userId,
        cardId,
        currency: "AUD",
        type: "TRANSFER",
        amount: "30",
        category: null,
        transferType: "IN",
      },
      {
        id: "tx-5",
        userId,
        cardId,
        currency: "AUD",
        type: "TRANSFER",
        amount: "10",
        category: null,
        transferType: "OUT",
      },
    ]);

    const result = await calculateCardBalance(prismaMock as never, cardId, userId);

    expect(result).toEqual({ balances: [{ currency: "AUD", balance: 150 }] });
    // 100 + 50 - 20 + 30 - 10 = 150
  });

  it("groups balances by currency without throwing on mixed currencies", async () => {
    prismaMock.card.findFirst.mockResolvedValue({ id: cardId });
    prismaMock.transaction.findMany.mockResolvedValue([
      {
        id: "tx-1",
        userId,
        cardId,
        currency: "AUD",
        type: "STANDARD",
        amount: "100",
        category: { type: "INCOME" },
        transferType: null,
      },
      {
        id: "tx-2",
        userId,
        cardId,
        currency: "USD",
        type: "STANDARD",
        amount: "50",
        category: { type: "EXPENSE" },
        transferType: null,
      },
      {
        id: "tx-3",
        userId,
        cardId,
        currency: "AUD",
        type: "STANDARD",
        amount: "30",
        category: { type: "EXPENSE" },
        transferType: null,
      },
    ]);

    const result = await calculateCardBalance(prismaMock as never, cardId, userId);

    expect(result.balances).toEqual(
      expect.arrayContaining([
        { currency: "AUD", balance: 70 }, // 100 - 30
        { currency: "USD", balance: -50 }, // -50
      ]),
    );
  });

  it("decrypts each amount via readAmount", async () => {
    const encryptedAmounts = ["enc-100", "enc-50"];
    prismaMock.card.findFirst.mockResolvedValue({ id: cardId });
    prismaMock.transaction.findMany.mockResolvedValue([
      {
        id: "tx-1",
        userId,
        cardId,
        currency,
        type: "STANDARD",
        amount: encryptedAmounts[0],
        category: { type: "INCOME" },
        transferType: null,
      },
      {
        id: "tx-2",
        userId,
        cardId,
        currency,
        type: "STANDARD",
        amount: encryptedAmounts[1],
        category: { type: "EXPENSE" },
        transferType: null,
      },
    ]);

    await calculateCardBalance(prismaMock as never, cardId, userId);

    expect(readAmountMock).toHaveBeenCalledWith(encryptedAmounts[0]);
    expect(readAmountMock).toHaveBeenCalledWith(encryptedAmounts[1]);
  });
});
