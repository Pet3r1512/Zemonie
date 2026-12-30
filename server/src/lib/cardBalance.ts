import type { Prisma, SupportedCurrency } from "@prisma/client";
import { readAmount } from "./crypto";
import lockUserBalanceUpdates from "./lockUserBalanceUpdates";
import { TRPCError } from "@trpc/server";

export type CurrencyBalance = {
  currency: SupportedCurrency;
  balance: number;
};

export async function calculateCardBalance(
  tx: Prisma.TransactionClient,
  cardId: string,
  userId: string,
): Promise<{ balances: CurrencyBalance[] }> {
  await lockUserBalanceUpdates(tx, userId);

  const card = await tx.card.findFirst({
    where: { id: cardId },
    select: { id: true },
  });

  if (!card) {
    throw new TRPCError({ code: "NOT_FOUND", message: `Card ${cardId} not found` });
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

  const balancesByCurrency = new Map<SupportedCurrency, number>();

  for (const transaction of transactions) {
    const amount = await readAmount(transaction.amount);
    let signedAmount = amount;

    if (transaction.type === "OPENING_BALANCE") {
      signedAmount = amount;
    } else if (transaction.type === "STANDARD") {
      signedAmount = transaction.category?.type === "INCOME" ? amount : -amount;
    } else if (transaction.type === "TRANSFER") {
      signedAmount = transaction.transferType === "IN" ? amount : -amount;
    }

    const current = balancesByCurrency.get(transaction.currency) ?? 0;
    balancesByCurrency.set(transaction.currency, current + signedAmount);
  }

  const balances: CurrencyBalance[] = Array.from(balancesByCurrency.entries()).map(
    ([currency, balance]) => ({ currency, balance }),
  );

  return { balances };
}
