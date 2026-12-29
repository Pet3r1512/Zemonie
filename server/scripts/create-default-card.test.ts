import type { PrismaClient } from "@prisma/client";
import { readAmount, writeAmount } from "@/lib/crypto";
import { describe, expect, it, vi } from "vitest";
import { migrateExistingUsersToDefaultCards } from "./create-default-card";

type Currency = "AUD" | "USD" | "VND";
type CategoryType = "INCOME" | "EXPENSE";
type TransactionType = "STANDARD" | "OPENING_BALANCE" | "TRANSFER";
type TransferType = "IN" | "OUT";

type BalanceRow = {
  userId: string;
  amount: string;
  currency: Currency;
};

type UserRow = {
  id: string;
  createdAt: Date;
  balances: BalanceRow[];
  userPreferences: { currency: Currency }[];
};

type CardRow = {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  color: string;
  currency: Currency;
  isMain: boolean;
  isArchived: boolean;
  archivedAt: Date | null;
};

type TransactionRow = {
  id: string;
  userId: string;
  cardId: string | null;
  categoryId: number | null;
  amount: string;
  currency: Currency;
  type: TransactionType;
  transferType: TransferType | null;
  category: { type: CategoryType } | null;
  description: string | null;
  createdAt: Date;
};

type SeedUser = {
  id: string;
  createdAt?: Date;
  balance?: { amount: number; currency?: Currency };
  preferenceCurrency?: Currency;
};

type SeedCard = {
  id: string;
  userId: string;
  name?: string;
  description?: string | null;
  color?: string;
  currency?: Currency;
  isMain?: boolean;
  isArchived?: boolean;
  archivedAt?: Date | null;
};

type SeedTransaction = {
  id: string;
  userId: string;
  cardId?: string | null;
  amount: number;
  categoryType?: CategoryType | null;
  currency?: Currency;
  type?: TransactionType;
  transferType?: TransferType | null;
  description?: string | null;
  createdAt?: Date;
};

type Seed = {
  users: SeedUser[];
  cards?: SeedCard[];
  transactions?: SeedTransaction[];
};

type State = {
  users: UserRow[];
  cards: CardRow[];
  transactions: TransactionRow[];
};

type UserFindManyArgs = {
  where?: {
    cards?: { none?: Record<string, never> };
    transactions?: { some?: { cardId?: string | null } };
  };
};

type CardFindManyArgs = {
  where?: { id?: { startsWith?: string } };
};

type CardUpsertArgs = {
  where: { id: string };
  update: Record<string, never>;
  create: {
    id: string;
    userId: string;
    name: string;
    description: string | null;
    color: string;
    currency: Currency;
    isMain: boolean;
    isArchived: boolean;
    archivedAt: Date | null;
  };
};

type TransactionUpdateManyArgs = {
  where: { userId: string; cardId: string | null };
  data: { cardId: string };
};

type TransactionUpsertArgs = {
  where: { id: string };
  update: { amount?: string };
  create: {
    id: string;
    userId: string;
    cardId: string | null;
    categoryId: number | null;
    amount: string;
    currency: Currency;
    type: TransactionType;
    description: string | null;
    createdAt: Date;
  };
};

type TransactionCreateArgs = {
  data: {
    id: string;
    userId: string;
    cardId: string | null;
    categoryId: number | null;
    amount: string;
    currency: Currency;
    type: TransactionType;
    description: string | null;
    createdAt: Date;
  };
};

type TransactionUpdateArgs = {
  where: { id: string };
  data: { amount?: string; cardId?: string; currency?: Currency };
};

type TransactionDeleteArgs = {
  where: { id: string };
};

type BalanceFindUniqueArgs = {
  where: { userId: string };
};

const DEFAULT_CREATED_AT = new Date("2025-01-01T00:00:00.000Z");
const DEFAULT_TRANSACTION_AT = new Date("2025-06-01T00:00:00.000Z");

async function createFakePrisma(seed: Seed) {
  const users: UserRow[] = await Promise.all(
    seed.users.map(async (user) => ({
      id: user.id,
      createdAt: user.createdAt ?? DEFAULT_CREATED_AT,
      balances: user.balance
        ? [
            {
              userId: user.id,
              amount: await writeAmount(user.balance.amount),
              currency: user.balance.currency ?? "AUD",
            },
          ]
        : [],
      userPreferences: user.preferenceCurrency ? [{ currency: user.preferenceCurrency }] : [],
    })),
  );

  const cards: CardRow[] = (seed.cards ?? []).map((card) => ({
    id: card.id,
    userId: card.userId,
    name: card.name ?? "Existing card",
    description: card.description ?? null,
    color: card.color ?? "#000000",
    currency: card.currency ?? "AUD",
    isMain: card.isMain ?? true,
    isArchived: card.isArchived ?? false,
    archivedAt: card.archivedAt ?? null,
  }));

  const transactions: TransactionRow[] = await Promise.all(
    (seed.transactions ?? []).map(async (transaction) => ({
      id: transaction.id,
      userId: transaction.userId,
      cardId: transaction.cardId ?? null,
      categoryId: null,
      amount: await writeAmount(transaction.amount),
      currency: transaction.currency ?? "AUD",
      type: transaction.type ?? "STANDARD",
      transferType: transaction.transferType ?? null,
      category: transaction.categoryType ? { type: transaction.categoryType } : null,
      description: transaction.description ?? null,
      createdAt: transaction.createdAt ?? DEFAULT_TRANSACTION_AT,
    })),
  );

  const state: State = { users, cards, transactions };

  const queryRawMock = vi.fn(async (query?: unknown) => {
    const sql = Array.isArray(query) ? query.join("") : String(query ?? "");
    if (sql.includes("FOR UPDATE")) {
      return [];
    }
    const hasMismatch = transactions.some((transaction) => {
      if (!transaction.cardId) return false;
      const card = cards.find((candidate) => candidate.id === transaction.cardId);
      return card !== undefined && card.userId !== transaction.userId;
    });
    return [{ hasMismatch }];
  });

  const fake = {
    user: {
      findMany: async (args: UserFindManyArgs) => {
        if (args.where?.cards?.none) {
          return users
            .filter((user) => !cards.some((card) => card.userId === user.id))
            .map((user) => ({
              id: user.id,
              balances: user.balances.slice(0, 1).map((balance) => ({
                currency: balance.currency,
              })),
              userPreferences: user.userPreferences.slice(0, 1).map((preference) => ({
                currency: preference.currency,
              })),
            }));
        }

        if (args.where?.transactions?.some) {
          const cardId = args.where.transactions.some.cardId ?? null;
          return users
            .filter((user) =>
              transactions.some(
                (transaction) => transaction.userId === user.id && transaction.cardId === cardId,
              ),
            )
            .map((user) => ({ id: user.id }));
        }

        return [];
      },
      count: async () => {
        return users.filter((user) => {
          const hasActiveMain = cards.some(
            (card) => card.userId === user.id && card.isMain === true && card.isArchived === false,
          );
          return !hasActiveMain;
        }).length;
      },
    },
    card: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        return cards.find((card) => card.id === where.id) ?? null;
      },
      upsert: async (args: CardUpsertArgs) => {
        const existing = cards.find((card) => card.id === args.where.id);
        if (existing) return existing;

        const card: CardRow = { ...args.create };
        cards.push(card);
        return card;
      },
      findMany: async (args: CardFindManyArgs) => {
        const prefix = args.where?.id?.startsWith ?? "";
        return cards
          .filter((card) => card.id.startsWith(prefix))
          .map((card) => {
            const user = users.find((candidate) => candidate.id === card.userId);
            if (!user) throw new Error(`Missing card user: ${card.userId}`);

            return {
              id: card.id,
              userId: card.userId,
              currency: card.currency,
              user: {
                createdAt: user.createdAt,
              },
            };
          });
      },
    },
    balance: {
      findUnique: async ({ where }: BalanceFindUniqueArgs) => {
        const user = users.find((u) => u.id === where.userId);
        if (!user || !user.balances[0]) return null;
        return { amount: user.balances[0].amount };
      },
    },
    transaction: {
      findMany: async ({ where }: { where: { userId: string } }) => {
        return transactions.filter((transaction) => transaction.userId === where.userId);
      },
      create: async ({ data }: TransactionCreateArgs) => {
        const transaction: TransactionRow = {
          id: data.id,
          userId: data.userId,
          cardId: data.cardId,
          categoryId: data.categoryId,
          amount: data.amount,
          currency: data.currency,
          type: data.type,
          transferType: null,
          category: null,
          description: data.description,
          createdAt: data.createdAt,
        };
        transactions.push(transaction);
        return transaction;
      },
      update: async ({ where, data }: TransactionUpdateArgs) => {
        const index = transactions.findIndex((t) => t.id === where.id);
        if (index === -1) throw new Error(`Transaction not found: ${where.id}`);
        if (data.amount !== undefined) transactions[index].amount = data.amount;
        if (data.cardId !== undefined) transactions[index].cardId = data.cardId;
        if (data.currency !== undefined) transactions[index].currency = data.currency;
        return transactions[index];
      },
      delete: async ({ where }: TransactionDeleteArgs) => {
        const index = transactions.findIndex((t) => t.id === where.id);
        if (index === -1) throw new Error(`Transaction not found: ${where.id}`);
        return transactions.splice(index, 1)[0];
      },
      updateMany: async (args: TransactionUpdateManyArgs) => {
        let count = 0;
        for (const transaction of transactions) {
          if (
            transaction.userId === args.where.userId &&
            transaction.cardId === args.where.cardId
          ) {
            transaction.cardId = args.data.cardId;
            count++;
          }
        }
        return { count };
      },
      upsert: async (args: TransactionUpsertArgs) => {
        const existing = transactions.find((transaction) => transaction.id === args.where.id);
        if (existing) {
          if (args.update.amount !== undefined) {
            existing.amount = args.update.amount;
          }
          return existing;
        }

        const transaction: TransactionRow = {
          id: args.create.id,
          userId: args.create.userId,
          cardId: args.create.cardId,
          categoryId: args.create.categoryId,
          amount: args.create.amount,
          currency: args.create.currency,
          type: args.create.type,
          transferType: null,
          category: null,
          description: args.create.description,
          createdAt: args.create.createdAt,
        };
        transactions.push(transaction);
        return transaction;
      },
      count: async ({ where }: { where: { cardId: string | null } }) => {
        return transactions.filter((transaction) => transaction.cardId === where.cardId).length;
      },
    },
    $transaction: async (callback: (tx: PrismaClient) => Promise<unknown>) => {
      const snapshot = structuredClone({ users, cards, transactions });
      try {
        return await callback(fake as unknown as PrismaClient);
      } catch (error) {
        users.splice(0, users.length, ...snapshot.users);
        cards.splice(0, cards.length, ...snapshot.cards);
        transactions.splice(0, transactions.length, ...snapshot.transactions);
        throw error;
      }
    },
    $queryRaw: queryRawMock,
  } as unknown as PrismaClient;

  return { prisma: fake, state, queryRaw: queryRawMock };
}

async function representedBalance(transactions: TransactionRow[]) {
  let total = 0;
  for (const transaction of transactions) {
    const amount = await readAmount(transaction.amount);
    if (transaction.type === "OPENING_BALANCE") total += amount;
    else if (transaction.type === "TRANSFER") {
      total += transaction.transferType === "IN" ? amount : -amount;
    } else total += transaction.category?.type === "INCOME" ? amount : -amount;
  }
  return total;
}

describe("migrateExistingUsersToDefaultCards", () => {
  it("creates one default card per user and only assigns each user's transactions", async () => {
    const { prisma, state } = await createFakePrisma({
      users: [
        {
          id: "user-1",
          createdAt: new Date("2025-01-02T00:00:00.000Z"),
          balance: { amount: 25, currency: "USD" },
          preferenceCurrency: "AUD",
        },
        {
          id: "user-2",
          balance: { amount: 10, currency: "VND" },
          preferenceCurrency: "USD",
        },
        { id: "user-3" },
      ],
      transactions: [
        {
          id: "tx-1",
          userId: "user-1",
          amount: 25,
          categoryType: "INCOME",
          currency: "USD",
          description: "salary",
          createdAt: new Date("2025-05-01T00:00:00.000Z"),
        },
        {
          id: "tx-2",
          userId: "user-2",
          amount: 10,
          categoryType: "INCOME",
          currency: "VND",
        },
      ],
    });

    const originalTransaction = structuredClone(state.transactions[0]);

    const summary = await migrateExistingUsersToDefaultCards(prisma);

    expect(summary).toEqual({
      usersProcessed: 3,
      cardsCreated: 3,
      transactionsAssigned: 2,
      openingBalancesCreated: 0,
    });

    expect(state.cards).toHaveLength(3);
    const cardsByUser = new Map(state.cards.map((card) => [card.userId, card]));
    expect(cardsByUser.get("user-1")).toMatchObject({
      id: "default-card-user-1",
      name: "Default card",
      description: "Default card for your existing account",
      color: "#ff7900",
      currency: "USD",
      isMain: true,
      isArchived: false,
      archivedAt: null,
    });
    expect(cardsByUser.get("user-2")?.currency).toBe("VND");
    expect(cardsByUser.get("user-3")?.currency).toBe("AUD");

    expect(state.transactions.find((tx) => tx.id === "tx-1")).toEqual({
      ...originalTransaction,
      cardId: "default-card-user-1",
    });
    expect(state.transactions.find((tx) => tx.id === "tx-2")?.cardId).toBe("default-card-user-2");
  });

  it("creates residual opening balances only when required to preserve stored balances", async () => {
    const createdAt = new Date("2024-12-01T00:00:00.000Z");
    const { prisma, state } = await createFakePrisma({
      users: [
        {
          id: "user-residual",
          createdAt,
          balance: { amount: 100, currency: "USD" },
        },
        {
          id: "user-no-transactions",
          createdAt,
          preferenceCurrency: "VND",
          balance: { amount: 50, currency: "VND" },
        },
        {
          id: "user-represented",
          createdAt,
          balance: { amount: 30, currency: "AUD" },
        },
        { id: "user-zero", createdAt },
        { id: "user-no-balance-with-transactions", createdAt },
        {
          id: "user-negative-residual",
          createdAt,
          balance: { amount: 0, currency: "AUD" },
        },
        {
          id: "user-negative-no-transactions",
          createdAt,
          balance: { amount: -20, currency: "AUD" },
        },
      ],
      transactions: [
        {
          id: "income-30",
          userId: "user-residual",
          amount: 30,
          categoryType: "INCOME",
          currency: "USD",
        },
        {
          id: "expense-20",
          userId: "user-residual",
          amount: 20,
          categoryType: "EXPENSE",
          currency: "USD",
        },
        {
          id: "income-30-represented",
          userId: "user-represented",
          amount: 30,
          categoryType: "INCOME",
        },
        {
          id: "income-10-zero-balance",
          userId: "user-negative-residual",
          amount: 10,
          categoryType: "INCOME",
        },
        {
          id: "income-15-no-balance",
          userId: "user-no-balance-with-transactions",
          amount: 15,
          categoryType: "INCOME",
        },
      ],
    });

    const summary = await migrateExistingUsersToDefaultCards(prisma);

    expect(summary.usersProcessed).toBe(7);
    expect(summary.cardsCreated).toBe(7);
    expect(summary.transactionsAssigned).toBe(5);
    expect(summary.openingBalancesCreated).toBe(4);

    const openings = state.transactions
      .filter((transaction) => transaction.type === "OPENING_BALANCE")
      .toSorted((a, b) => a.id.localeCompare(b.id));

    expect(openings.map((transaction) => transaction.id)).toEqual([
      "opening-balance-user-negative-no-transactions",
      "opening-balance-user-negative-residual",
      "opening-balance-user-no-transactions",
      "opening-balance-user-residual",
    ]);

    const expected = [
      {
        id: "opening-balance-user-residual",
        userId: "user-residual",
        cardId: "default-card-user-residual",
        amount: 90,
        currency: "USD",
      },
      {
        id: "opening-balance-user-no-transactions",
        userId: "user-no-transactions",
        cardId: "default-card-user-no-transactions",
        amount: 50,
        currency: "VND",
      },
      {
        id: "opening-balance-user-negative-residual",
        userId: "user-negative-residual",
        cardId: "default-card-user-negative-residual",
        amount: -10,
        currency: "AUD",
      },
      {
        id: "opening-balance-user-negative-no-transactions",
        userId: "user-negative-no-transactions",
        cardId: "default-card-user-negative-no-transactions",
        amount: -20,
        currency: "AUD",
      },
    ];

    for (const item of expected) {
      const opening = state.transactions.find((transaction) => transaction.id === item.id);
      expect(opening).toMatchObject({
        userId: item.userId,
        cardId: item.cardId,
        categoryId: null,
        category: null,
        currency: item.currency,
        type: "OPENING_BALANCE",
        description: null,
        createdAt,
      });
      expect(opening).toBeDefined();
      expect(await readAmount(opening!.amount)).toBe(item.amount);
    }

    expect(
      state.transactions.some(
        (transaction) =>
          transaction.id === "opening-balance-user-represented" ||
          transaction.id === "opening-balance-user-zero" ||
          transaction.id === "opening-balance-user-no-balance-with-transactions",
      ),
    ).toBe(false);

    for (const user of state.users) {
      const userTransactions = state.transactions.filter(
        (transaction) => transaction.userId === user.id,
      );
      if (!user.balances[0]) {
        const expectedRepresented = user.id === "user-no-balance-with-transactions" ? 15 : 0;
        expect(await representedBalance(userTransactions)).toBe(expectedRepresented);
        continue;
      }
      const storedBalance = await readAmount(user.balances[0].amount);
      expect(await representedBalance(userTransactions)).toBeCloseTo(storedBalance, 8);
    }
  });

  it("is idempotent on rerun and does not duplicate cards or opening balances", async () => {
    const { prisma, state } = await createFakePrisma({
      users: [
        { id: "user-1", balance: { amount: 100, currency: "AUD" } },
        {
          id: "user-2",
          createdAt: new Date("2025-02-01T00:00:00.000Z"),
          balance: { amount: 50, currency: "USD" },
        },
        { id: "user-3", balance: { amount: 0, currency: "VND" } },
      ],
      transactions: [
        { id: "tx-1", userId: "user-1", amount: 30, categoryType: "INCOME" },
        { id: "tx-2", userId: "user-1", amount: 20, categoryType: "EXPENSE" },
      ],
    });

    const first = await migrateExistingUsersToDefaultCards(prisma);
    expect(first).toEqual({
      usersProcessed: 3,
      cardsCreated: 3,
      transactionsAssigned: 2,
      openingBalancesCreated: 2,
    });

    const cardCount = state.cards.length;
    const transactionCount = state.transactions.length;
    const openingCiphertext = state.transactions.find(
      (transaction) => transaction.id === "opening-balance-user-1",
    )?.amount;

    const second = await migrateExistingUsersToDefaultCards(prisma);

    expect(second).toEqual({
      usersProcessed: 0,
      cardsCreated: 0,
      transactionsAssigned: 0,
      openingBalancesCreated: 0,
    });
    expect(state.cards).toHaveLength(cardCount);
    expect(state.transactions).toHaveLength(transactionCount);
    expect(
      state.transactions.find((transaction) => transaction.id === "opening-balance-user-1")?.amount,
    ).toBe(openingCiphertext);
  });

  it("reuses an existing default card and assigns remaining unassigned transactions", async () => {
    const { prisma, state } = await createFakePrisma({
      users: [{ id: "user-1", balance: { amount: 5, currency: "AUD" } }],
      cards: [
        {
          id: "default-card-user-1",
          userId: "user-1",
          name: "Default card",
          description: "Default card for your existing account",
          color: "#ff7900",
          currency: "AUD",
          isMain: true,
          isArchived: false,
        },
      ],
      transactions: [
        {
          id: "tx-1",
          userId: "user-1",
          cardId: "default-card-user-1",
          amount: 10,
          categoryType: "INCOME",
        },
        { id: "tx-2", userId: "user-1", amount: 5, categoryType: "EXPENSE" },
      ],
    });

    const summary = await migrateExistingUsersToDefaultCards(prisma);

    expect(summary).toEqual({
      usersProcessed: 0,
      cardsCreated: 0,
      transactionsAssigned: 1,
      openingBalancesCreated: 0,
    });
    expect(state.cards).toHaveLength(1);
    expect(
      state.transactions.every((transaction) => transaction.cardId === "default-card-user-1"),
    ).toBe(true);
  });

  it("rejects an existing deterministic card belonging to another user", async () => {
    const { prisma, state } = await createFakePrisma({
      users: [{ id: "user-1" }, { id: "user-2" }],
      cards: [{ id: "default-card-user-1", userId: "user-2" }],
    });

    await expect(migrateExistingUsersToDefaultCards(prisma)).rejects.toThrow(
      "Default card ownership mismatch for user user-1",
    );
    expect(state.cards).toHaveLength(1);
    expect(state.cards[0]?.userId).toBe("user-2");
  });

  it("rejects unassigned transactions when the default card is missing", async () => {
    const { prisma } = await createFakePrisma({
      users: [{ id: "user-1" }],
      cards: [{ id: "custom-card-user-1", userId: "user-1" }],
      transactions: [{ id: "tx-1", userId: "user-1", amount: 5, categoryType: "EXPENSE" }],
    });

    await expect(migrateExistingUsersToDefaultCards(prisma)).rejects.toThrow(
      "User user-1 has unassigned transactions but no default card",
    );
  });

  it("rejects transactions assigned to another user's card", async () => {
    const { prisma } = await createFakePrisma({
      users: [{ id: "user-1", balance: { amount: 10, currency: "AUD" } }, { id: "user-2" }],
      cards: [{ id: "other-card", userId: "user-2", isMain: true }],
      transactions: [
        {
          id: "tx-1",
          userId: "user-1",
          cardId: "other-card",
          amount: 10,
          categoryType: "INCOME",
        },
      ],
    });

    await expect(migrateExistingUsersToDefaultCards(prisma)).rejects.toThrow(
      "Found transaction(s) assigned to another user's card",
    );
  });

  it("rejects migration when a user has no active main card", async () => {
    const { prisma } = await createFakePrisma({
      users: [{ id: "user-1" }],
      cards: [{ id: "custom-card-user-1", userId: "user-1", isMain: false }],
    });

    await expect(migrateExistingUsersToDefaultCards(prisma)).rejects.toThrow(
      "1 user(s) do not have an active main card after migration",
    );
  });

  it("acquires the user balance lock before computing opening balances", async () => {
    const { prisma, state, queryRaw } = await createFakePrisma({
      users: [{ id: "user-1", balance: { amount: 100, currency: "AUD" } }],
      transactions: [{ id: "tx-1", userId: "user-1", amount: 30, categoryType: "INCOME" }],
    });

    await migrateExistingUsersToDefaultCards(prisma);

    const lockCall = queryRaw.mock.calls.find((call) =>
      Array.isArray(call[0]) ? call[0].join("").includes("FOR UPDATE") : false,
    );
    expect(lockCall).toBeDefined();

    const opening = state.transactions.find((tx) => tx.id === "opening-balance-user-1");
    expect(opening).toBeDefined();
    expect(await readAmount(opening!.amount)).toBe(70);
  });

  it("corrects opening balance on rerun when stored balance changes", async () => {
    const { prisma, state } = await createFakePrisma({
      users: [{ id: "user-1", balance: { amount: 100, currency: "AUD" } }],
      transactions: [{ id: "tx-1", userId: "user-1", amount: 30, categoryType: "INCOME" }],
    });

    const first = await migrateExistingUsersToDefaultCards(prisma);
    expect(first.openingBalancesCreated).toBe(1);

    const openingId = "opening-balance-user-1";
    let opening = state.transactions.find((tx) => tx.id === openingId);
    expect(opening).toBeDefined();
    expect(await readAmount(opening!.amount)).toBe(70);

    const user = state.users.find((u) => u.id === "user-1");
    user!.balances[0].amount = await writeAmount(200);

    const second = await migrateExistingUsersToDefaultCards(prisma);
    expect(second.openingBalancesCreated).toBe(1);

    const updatedOpening = state.transactions.find((tx) => tx.id === openingId);
    expect(await readAmount(updatedOpening!.amount)).toBe(170);
  });

  it("deletes stale opening balance on rerun when stored balance matches history", async () => {
    const { prisma, state } = await createFakePrisma({
      users: [{ id: "user-1", balance: { amount: 100, currency: "AUD" } }],
      transactions: [{ id: "tx-1", userId: "user-1", amount: 30, categoryType: "INCOME" }],
    });

    const first = await migrateExistingUsersToDefaultCards(prisma);
    expect(first.openingBalancesCreated).toBe(1);

    const openingId = "opening-balance-user-1";
    let opening = state.transactions.find((tx) => tx.id === openingId);
    expect(opening).toBeDefined();
    expect(await readAmount(opening!.amount)).toBe(70);

    const user = state.users.find((u) => u.id === "user-1");
    user!.balances[0].amount = await writeAmount(30);

    await migrateExistingUsersToDefaultCards(prisma);

    opening = state.transactions.find((tx) => tx.id === openingId);
    expect(opening).toBeUndefined();
  });
});
