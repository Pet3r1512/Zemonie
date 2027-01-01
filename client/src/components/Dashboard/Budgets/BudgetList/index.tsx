import { useQuery } from "@tanstack/react-query";
import getBudgets from "@/api/dashboard/budget/getBudgets";
import { Skeleton } from "@/components/ui/skeleton";
import { BudgetDetails } from "./BudgetDetails";
import BudgetItem from "./BudgetItem";
import { BudgetResponseType, BudgetTransactionType } from "./types";
import { useTranslation } from "react-i18next";

export default function BudgetListContainer() {
  const { data, isLoading } = useQuery({
    queryKey: ["budgets"],
    queryFn: getBudgets,
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <section
        aria-label="BudgetListContainer"
        className="rounded-[14px] border border-gray-200 bg-white p-5 flex flex-col gap-y-5 flex-1 shadow-sm dark:border-white/12 dark:bg-dark-card"
      >
        <Skeleton className="h-[220.5px] md:h-[196.5px] w-full" />
      </section>
    );
  }

  return (
    <section
      aria-label="BudgetListContainer"
      className="rounded-[14px] border border-gray-200 bg-white p-5 flex flex-col gap-y-5 flex-1 shadow-sm dark:border-white/12 dark:bg-dark-card"
    >
      <p className="font-display font-bold text-lg lg:text-xl text-gray-900 shrink-0 dark:text-white">
        {t("budgets.budgetByCategory")}
      </p>
      {data?.budgets.budgets.length !== 0 ? (
        data?.budgets.budgets.map((budget: BudgetResponseType) => {
          const budgetTransactions = (data?.budgets.transactions ?? []).filter(
            (transaction: BudgetTransactionType) => {
              const transactionTime = new Date(transaction.createdAt).getTime();
              return (
                transaction.categoryId === budget.categoryId &&
                transactionTime >= new Date(budget.startDate).getTime() &&
                transactionTime <= new Date(budget.endDate).getTime()
              );
            },
          );

          return (
            <BudgetDetails key={budget.id} budget={budget}>
              {(openDetails) => (
                <BudgetItem
                  budget={budget}
                  onViewDetails={openDetails}
                  childTransactions={budgetTransactions}
                />
              )}
            </BudgetDetails>
          );
        })
      ) : (
        <p className="text-gray-500 dark:text-gray-400">{t("budgets.noBudget")}</p>
      )}
    </section>
  );
}
