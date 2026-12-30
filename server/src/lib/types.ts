import { CategoryType, TransactionType, TransferType } from "@prisma/client";

export type BalanceTransaction = {
  id: string;
  amount: string;
  type: TransactionType;
  transferType: TransferType | null;
  category: { type: CategoryType } | null;
  currency: "AUD" | "USD" | "VND";
};
