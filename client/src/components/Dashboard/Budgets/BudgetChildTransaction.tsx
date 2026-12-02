import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  formatUserCalendarDate,
  formatUserDateShort,
  formatUserTime,
} from "@/helpers/userTimezone";
import { formatCurrency } from "@/helpers/formatCurrency";
import { Currency } from "@/api/users/createBalance";
import categoryColorDictionary from "@/types/CategoryDict";
import { ReceiptText } from "lucide-react";
import type { ButtonHTMLAttributes, Ref } from "react";
import { BudgetResponseType, BudgetTransactionType } from "./BudgetList/types";
import ParseISOStringDate from "@/helpers/parseISOStringData";

type BudgetChildTransactionsProps = {
  budget: BudgetResponseType;
  budgetTransactions: BudgetTransactionType[];
  currency?: Currency;
  onOpenChange?: (open: boolean) => void;
  ref?: Ref<HTMLButtonElement>;
} & Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "onClick" | "type" | "aria-label" | "title"
>;

export default function BudgetChildTransactions({
  budget,
  budgetTransactions,
  currency,
  onOpenChange,
  ref,
  ...triggerProps
}: BudgetChildTransactionsProps) {
  const displayCurrency = currency ?? budget.currency;
  const sortedTransactions = [...budgetTransactions].toSorted(
    (first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
  );
  const displayCurrencyTransactions = budgetTransactions.filter(
    (transaction) => transaction.currency === displayCurrency,
  );
  const excludedCurrencyCount = budgetTransactions.length - displayCurrencyTransactions.length;
  const totalSpent = displayCurrencyTransactions.reduce(
    (total, transaction) => total + Math.abs(transaction.amount),
    0,
  );
  const remaining = budget.amount - totalSpent;
  const category = categoryColorDictionary[budget.categoryId];

  return (
    <Drawer onOpenChange={onOpenChange}>
      <DrawerTrigger asChild>
        <Button
          ref={ref}
          {...triggerProps}
          type="button"
          size="icon"
          variant="ghost"
          aria-label="View budget transactions"
          title="View budget transactions"
          onClick={(event) => event.stopPropagation()}
        >
          <ReceiptText className="size-4" aria-hidden="true" />
        </Button>
      </DrawerTrigger>
      <DrawerContent className="h-[90dvh] max-h-[90dvh] overflow-hidden p-1.5 lg:w-[25vw] lg:max-w-none">
        <DrawerHeader className="shrink-0 text-left">
          <div className="flex items-center gap-2">
            <div className="space-y-2.5">
              <div className="flex items-center gap-x-2">
                {category?.icon}
                <DrawerTitle className="text-primary">Budget Breakdown</DrawerTitle>
              </div>
              <DrawerDescription>
                <span className="block">{category?.name ?? "Budget"}</span>
                <span className="block">
                  {formatUserCalendarDate(budget.startDate)} –{" "}
                  {formatUserCalendarDate(budget.endDate)}
                </span>
              </DrawerDescription>
            </div>
          </div>
        </DrawerHeader>
        <div className="grid shrink-0 grid-cols-1 gap-3 px-4 pb-4 md:grid-cols-2">
          <div className="rounded-lg border border-gray-200 p-3 dark:border-white/[0.07]">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">
              Total transactions
            </p>
            <p className="mt-1 text-lg font-semibold">{budgetTransactions.length}</p>
          </div>
          <div className="rounded-lg border border-gray-200 p-3 dark:border-white/[0.07]">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">Total spent</p>
            <p className="mt-1 text-lg font-semibold text-red-600 dark:text-red-400">
              {formatCurrency(totalSpent, displayCurrency)}
            </p>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {remaining >= 0
                ? `${formatCurrency(remaining, displayCurrency)} remaining`
                : `${formatCurrency(Math.abs(remaining), displayCurrency)} over budget`}
            </p>
            {excludedCurrencyCount > 0 && (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Excludes {excludedCurrencyCount}{" "}
                {excludedCurrencyCount === 1 ? "transaction" : "transactions"} in other currencies.
              </p>
            )}
          </div>
        </div>
        <div
          aria-label="Budget transactions"
          className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-6"
        >
          {sortedTransactions.length > 0 ? (
            sortedTransactions.map((transaction) => {
              const transactionCategory =
                categoryColorDictionary[String(transaction.categoryId ?? budget.categoryId)];
              const description = transaction.description?.trim();
              const categoryName = transactionCategory?.name ?? "Expense";
              const transactionTitle = description
                ? `${categoryName} • ${description}`
                : categoryName;

              return (
                <article
                  key={transaction.id}
                  className="flex items-center gap-3 rounded-xl border border-gray-200 p-3 dark:border-white/[0.07]"
                >
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gray-100 dark:bg-white/10">
                    {transactionCategory?.icon ?? <ReceiptText className="size-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{transactionTitle}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {ParseISOStringDate({ date: formatUserDateShort(transaction.createdAt) })} ·{" "}
                      {formatUserTime(transaction.createdAt)}
                    </p>
                    {transaction.parentTransactionId && (
                      <Badge variant="outline" className="mt-1 text-xs">
                        Recurring
                      </Badge>
                    )}
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-red-600 dark:text-red-400">
                    −{formatCurrency(Math.abs(transaction.amount), transaction.currency)}
                  </p>
                </article>
              );
            })
          ) : (
            <div className="rounded-xl border border-dashed border-gray-300 p-6 text-center dark:border-white/[0.12]">
              <p className="font-medium">No transactions yet</p>
              <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                Transactions for this category and budget period will appear here.
              </p>
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
