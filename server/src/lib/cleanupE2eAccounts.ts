import prisma from "./prisma";

const E2E_EMAIL_FILTER = {
  startsWith: "e2e-",
  endsWith: "@example.com",
};

export async function cleanupE2eAccounts() {
  if (process.env.E2E_CLEANUP_ENABLED !== "true") {
    throw new Error("E2E account cleanup is disabled");
  }

  const users = await prisma.user.findMany({
    where: { email: E2E_EMAIL_FILTER },
    select: { id: true },
  });

  for (const user of users) {
    await prisma.$transaction(async (tx) => {
      const transactions = await tx.transaction.findMany({
        where: { userId: user.id },
        select: { id: true },
      });
      const transactionIds = transactions.map(({ id }) => id);

      const budgets = await tx.budget.findMany({
        where: { userId: user.id },
        select: { id: true },
      });
      const budgetIds = budgets.map(({ id }) => id);

      await tx.pendingTransaction.deleteMany({
        where: {
          OR: [{ userId: user.id }, { transactionId: { in: transactionIds } }],
        },
      });
      await tx.pendingBudget.deleteMany({
        where: { OR: [{ userId: user.id }, { budgetId: { in: budgetIds } }] },
      });

      if (transactionIds.length > 0) {
        await tx.transaction.updateMany({
          where: { parentTransactionId: { in: transactionIds } },
          data: { parentTransactionId: null },
        });
        await tx.transaction.deleteMany({ where: { id: { in: transactionIds } } });
      }

      if (budgetIds.length > 0) {
        await tx.budget.updateMany({
          where: { parentBudgetId: { in: budgetIds } },
          data: { parentBudgetId: null },
        });
        await tx.budget.deleteMany({ where: { id: { in: budgetIds } } });
      }

      await tx.category.deleteMany({ where: { userId: user.id } });
      await tx.card.deleteMany({ where: { userId: user.id } });
      await tx.user.delete({ where: { id: user.id } });
    });
  }

  return users.length;
}
