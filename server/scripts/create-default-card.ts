import { PrismaNeon } from "@prisma/adapter-neon";
import {
  PrismaClient,
  type CategoryType,
  type TransferType,
  type TransactionType,
} from "@prisma/client";
import { readAmount, writeAmount } from "@/lib/crypto";
import lockUserBalanceUpdates from "@/lib/lockUserBalanceUpdates";
import { pathToFileURL } from "node:url";

const DEFAULT_CARD_ID_PREFIX = "default-card-";
const defaultCardId = (userId: string) => `${DEFAULT_CARD_ID_PREFIX}${userId}`;
const openingBalanceId = (userId: string) => `opening-balance-${userId}`;
const BALANCE_TOLERANCE = 1e-8;
// Migration transactions can sequentially decrypt an entire user's transaction history,
// which may exceed Prisma's default 5s interactive-transaction timeout.
// 60s is ample for supported history sizes while still bounding lock hold time.
const TRANSACTION_TIMEOUT_MS = 60_000;

const DEFAULT_CARD = {
  name: "Default card",
  description: "Default card for your existing account",
  color: "#ff7900",
  isMain: true,
  isArchived: false,
  archivedAt: null,
};

export type MigrationSummary = {
  usersProcessed: number;
  cardsCreated: number;
  transactionsAssigned: number;
  openingBalancesCreated: number;
};

type BalanceTransaction = {
  id: string;
  amount: string;
  type: TransactionType;
  transferType: TransferType | null;
  category: { type: CategoryType } | null;
};

function signedTransactionAmount(transaction: BalanceTransaction, amount: number) {
  if (transaction.type === "OPENING_BALANCE") return amount;

  if (transaction.type === "TRANSFER") {
    if (transaction.transferType === "IN") return amount;
    if (transaction.transferType === "OUT") return -amount;
    throw new Error(`Transaction ${transaction.id} has an invalid transfer type`);
  }

  return transaction.category?.type === "INCOME" ? amount : -amount;
}

async function calculateRepresentedBalance(transactions: BalanceTransaction[]) {
  let total = 0;

  for (const transaction of transactions) {
    const amount = await readAmount(transaction.amount);
    total += signedTransactionAmount(transaction, amount);
  }

  return total;
}

async function assertEveryUserHasActiveMainCard(prisma: PrismaClient) {
  const usersWithoutActiveMain = await prisma.user.count({
    where: {
      cards: {
        none: {
          isMain: true,
          isArchived: false,
        },
      },
    },
  });

  if (usersWithoutActiveMain > 0) {
    throw new Error(
      `${usersWithoutActiveMain} user(s) do not have an active main card after migration`,
    );
  }
}

async function assertNoCrossUserCardAssignments(prisma: PrismaClient) {
  const [result] = await prisma.$queryRaw<{ hasMismatch: boolean }[]>`
    SELECT EXISTS (
      SELECT 1
      FROM "Transaction" t
      JOIN "Card" c ON c.id = t."cardId"
      WHERE t."userId" <> c."userId"
    ) AS "hasMismatch"
  `;

  if (result?.hasMismatch) {
    throw new Error("Found transaction(s) assigned to another user's card");
  }
}

export async function migrateExistingUsersToDefaultCards(
  prisma: PrismaClient,
): Promise<MigrationSummary> {
  const users = await prisma.user.findMany({
    where: {
      cards: { none: {} },
    },
    select: {
      id: true,
      balances: {
        select: { currency: true },
        take: 1,
      },
      userPreferences: {
        select: { currency: true },
        take: 1,
      },
    },
  });

  let cardsCreated = 0;

  for (const user of users) {
    await prisma.$transaction(async (tx) => {
      const cardId = defaultCardId(user.id);

      const existing = await tx.card.findUnique({
        where: {
          id: cardId,
        },
        select: {
          id: true,
          userId: true,
        },
      });

      if (existing && existing.userId !== user.id) {
        throw new Error(`Default card ownership mismatch for user ${user.id}`);
      }

      await tx.card.upsert({
        where: { id: cardId },
        update: {},
        create: {
          id: cardId,
          userId: user.id,
          name: DEFAULT_CARD.name,
          description: DEFAULT_CARD.description,
          color: DEFAULT_CARD.color,
          currency: user.balances[0]?.currency ?? user.userPreferences[0]?.currency ?? "AUD",
          isMain: DEFAULT_CARD.isMain,
          isArchived: DEFAULT_CARD.isArchived,
          archivedAt: DEFAULT_CARD.archivedAt,
        },
      });

      if (!existing) cardsCreated++;
    });
  }

  const usersWithUnassignedTransactions = await prisma.user.findMany({
    where: {
      transactions: {
        some: {
          cardId: null,
        },
      },
    },
    select: {
      id: true,
    },
  });

  let transactionsAssigned = 0;

  for (const user of usersWithUnassignedTransactions) {
    const cardId = defaultCardId(user.id);

    const defaultCard = await prisma.card.findUnique({
      where: { id: cardId },
      select: { id: true, userId: true },
    });

    if (!defaultCard) {
      throw new Error(`User ${user.id} has unassigned transactions but no default card`);
    }

    if (defaultCard.userId !== user.id) {
      throw new Error(`Default card ownership mismatch for user ${user.id}`);
    }

    const result = await prisma.transaction.updateMany({
      where: {
        userId: user.id,
        cardId: null,
      },
      data: {
        cardId,
      },
    });

    transactionsAssigned += result.count;
  }

  const defaultCards = await prisma.card.findMany({
    where: {
      id: { startsWith: DEFAULT_CARD_ID_PREFIX },
    },
    select: {
      id: true,
      userId: true,
      currency: true,
      user: {
        select: {
          createdAt: true,
        },
      },
    },
  });

  let openingBalancesCreated = 0;

  for (const card of defaultCards) {
    if (card.id !== defaultCardId(card.userId)) continue;

    await prisma.$transaction(
      async (tx) => {
        await lockUserBalanceUpdates(tx, card.userId);

        const balance = await tx.balance.findUnique({
          where: { userId: card.userId },
          select: { amount: true },
        });
        if (!balance) return;

        const storedBalance = await readAmount(balance.amount);

        const transactions = await tx.transaction.findMany({
          where: { userId: card.userId },
          select: {
            id: true,
            amount: true,
            type: true,
            transferType: true,
            category: { select: { type: true } },
          },
        });

        const openingId = openingBalanceId(card.userId);
        const existingOpening = transactions.find((transaction) => transaction.id === openingId);
        const representedWithoutOpening = await calculateRepresentedBalance(
          transactions.filter((transaction) => transaction.id !== openingId),
        );
        const desiredOpening = storedBalance - representedWithoutOpening;

        if (existingOpening) {
          const existingAmount = await readAmount(existingOpening.amount);
          if (Math.abs(existingAmount - desiredOpening) < BALANCE_TOLERANCE) {
            return;
          }
          if (Math.abs(desiredOpening) < BALANCE_TOLERANCE) {
            await tx.transaction.delete({ where: { id: openingId } });
            return;
          }
          await tx.transaction.update({
            where: { id: openingId },
            data: {
              amount: await writeAmount(desiredOpening),
              cardId: card.id,
              currency: card.currency,
            },
          });
          openingBalancesCreated++;
          return;
        }

        if (Math.abs(desiredOpening) < BALANCE_TOLERANCE) return;

        await tx.transaction.create({
          data: {
            id: openingId,
            userId: card.userId,
            cardId: card.id,
            categoryId: null,
            amount: await writeAmount(desiredOpening),
            currency: card.currency,
            type: "OPENING_BALANCE",
            description: null,
            createdAt: card.user.createdAt,
          },
        });

        openingBalancesCreated++;
      },
      { timeout: TRANSACTION_TIMEOUT_MS },
    );
  }

  await assertEveryUserHasActiveMainCard(prisma);
  await assertNoCrossUserCardAssignments(prisma);

  const unassignedCount = await prisma.transaction.count({
    where: {
      cardId: null,
    },
  });

  if (unassignedCount > 0) {
    throw new Error(`${unassignedCount} transaction(s) still have no card`);
  }

  return {
    usersProcessed: users.length,
    cardsCreated,
    transactionsAssigned,
    openingBalancesCreated,
  };
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not defined");
  }

  if (!process.env.ENCRYPTION_KEY) {
    throw new Error("ENCRYPTION_KEY is not defined");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaNeon({ connectionString }),
  });

  try {
    console.log("Starting create default cards...");
    const summary = await migrateExistingUsersToDefaultCards(prisma);
    console.log(
      `Done. Checked ${summary.usersProcessed} user(s), created ${summary.cardsCreated} default card(s), assigned ${summary.transactionsAssigned} transaction(s), created ${summary.openingBalancesCreated} opening balance(s).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error("Default card migration failed:", error);
    process.exit(1);
  });
}
