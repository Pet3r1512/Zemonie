import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";
import { pathToFileURL } from "node:url";

const defaultCardId = (userId: string) => `default-card-${userId}`;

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
};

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

  // oxlint-disable-next-line unicorn/consistent-function-scoping no-shadow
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
  };
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not defined");
  }

  const prisma = new PrismaClient({
    adapter: new PrismaNeon({ connectionString }),
  });

  try {
    console.log("Starting create default cards...");
    const summary = await migrateExistingUsersToDefaultCards(prisma);
    console.log(
      `Done. Checked ${summary.usersProcessed} user(s), created ${summary.cardsCreated} default card(s), assigned ${summary.transactionsAssigned} transaction(s).`,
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
