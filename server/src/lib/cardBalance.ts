import type { Prisma, SupportedCurrency } from "@prisma/client";
import { readAmount } from "./crypto";
import lockUserBalanceUpdates from "./lockUserBalanceUpdates";
import { TRPCError } from "@trpc/server";

export async function calculateCardBalance(
  tx: Prisma.TransactionClient,
  cardId: string,
  userId: string,
): Promise<{ balance: number; currency: SupportedCurrency }> {
  await lockUserBalanceUpdates(tx, userId);
  const currentCardCurrency = await tx.card.findFirst({
    where: {
      id: cardId,
      userId,
    },
    select: {
      currency: true,
    },
  });

  if (!currentCardCurrency) {
    throw new TRPCError({ code: "NOT_FOUND" });
  }

  const transactions = await tx.transaction.findMany({
    where: {
      userId,
      cardId,
    },
    include: {
      category: {
        select: {
          type: true,
        },
      },
    },
  });

  let total: number = 0;
  for (const transaction of transactions) {
    if (transaction.currency === currentCardCurrency?.currency) {
      if (transaction.type === "OPENING_BALANCE") {
        total += await readAmount(transaction.amount);
      }
      if (transaction.type === "STANDARD" && transaction.category?.type === "INCOME") {
        total += await readAmount(transaction.amount);
      }
      if (transaction.type === "STANDARD" && transaction.category?.type === "EXPENSE") {
        total -= await readAmount(transaction.amount);
      }
      if (transaction.type === "TRANSFER" && transaction.transferType === "IN") {
        total += await readAmount(transaction.amount);
      }
      if (transaction.type === "TRANSFER" && transaction.transferType === "OUT") {
        total -= await readAmount(transaction.amount);
      }
    } else {
      throw new Error("Cannot combine transactions with different currencies");
    }
  }

  return {
    balance: total,
    currency: currentCardCurrency?.currency,
  };
}
