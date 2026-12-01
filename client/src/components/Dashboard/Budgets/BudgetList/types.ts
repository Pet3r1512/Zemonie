import { Currency } from "@/api/users/createBalance";

export enum BudgetDuration {
  WEEK_1 = "WEEK_1",
  WEEK_2 = "WEEK_2",
  MONTH_1 = "MONTH_1",
  MONTH_3 = "MONTH_3",
  MONTH_6 = "MONTH_6",
  MONTH_12 = "MONTH_12",
}

export type BudgetResponseType = {
  id: string;
  userId: string;
  amount: number;
  spentAmount: number;
  categoryId: number;
  currency: Currency;
  createdAt: string;
  updatedAt: string;
  duration: BudgetDuration;
  startDate: string;
  endDate: string;
  isRecurring: boolean;
  isRollOver: boolean;
  name: string;
  parentBudgetId: string;
};

export type BudgetTransactionType = {
  id: string;
  categoryId: number | null;
  amount: number;
  currency: Currency;
  createdAt: string;
  description: string | null;
  parentTransactionId: string | null;
};
