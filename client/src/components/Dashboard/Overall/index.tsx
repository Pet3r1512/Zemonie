import useFetchCurrentMonthExpenses from "@/hooks/data/useFetchCurrentMonthExpense";
import useFetchCurrentMonthIncome from "@/hooks/data/useFetchCurrentMonthIncome";
import useUserPreferences from "@/hooks/users/useUserPreferences";
import { useQuery } from "@tanstack/react-query";
import { MoveDown, MoveUp, TrendingUp, Wallet } from "lucide-react";
import { ReactNode } from "react";
import Data from "./Data";
import { trpc } from "@/lib/trpc";

export type OverallDataType = {
  name: string;
  subtitle: string;
  icon: ReactNode;
  isLoading: boolean;
  isError: boolean;
  amount: number;
  currency?: string;
};

const now = new Date();
const currentMonth = now.getMonth() + 1; // 1-indexed
const currentYear = now.getFullYear();

export default function Overall() {
  const currency = useUserPreferences().data?.preferences?.currency ?? "AUD";
  const totalIncome = useFetchCurrentMonthIncome({
    month: currentMonth,
    year: currentYear,
  });
  const totalExpense = useFetchCurrentMonthExpenses({
    month: currentMonth,
    year: currentYear,
  });

  const balanceOptions = trpc.balances.getCurrentBalance.queryOptions();

  const balanceQuery = useQuery({
    ...balanceOptions,
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const latestTransactionsQuery = useQuery({
    ...trpc.transactions.getLatestIncomeAndExpenses.queryOptions(),
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const data: OverallDataType[] = [
    {
      name: "Total Balance",
      subtitle: "Current Balance",
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-blue-100 dark:bg-blue-900/30">
          <Wallet className="text-blue-500" />
        </div>
      ),
      isLoading: balanceQuery.isLoading,
      isError: balanceQuery.isError,
      amount: balanceQuery.data?.balance ?? 0,
      currency,
    },
    {
      name: "Net Savings",
      subtitle: "Current Month",
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-yellow-100 dark:bg-yellow-900/30">
          <TrendingUp className="text-yellow-500" />
        </div>
      ),
      isLoading: totalIncome.isLoading || totalExpense.isLoading,
      isError: totalIncome.isError || totalExpense.isError,
      amount:
        totalIncome.data?.totalCurrentMonthIncome.totalIncome -
        totalExpense.data?.totalCurrentMonthExpenses.totalExpensesAmount,
      currency,
    },
    {
      name: "Latest Income",
      subtitle: latestTransactionsQuery.data?.latestIncome?.description ?? "",
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-green-100 dark:bg-green-900/30">
          <MoveDown className="text-green-500" />
        </div>
      ),
      isLoading: latestTransactionsQuery.isLoading,
      isError: latestTransactionsQuery.isError,
      amount: latestTransactionsQuery.data?.latestIncome?.amount ?? 0,
      currency,
    },
    {
      name: "Latest Expense",
      subtitle: latestTransactionsQuery.data?.latestExpense?.description ?? "",
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-red-100 dark:bg-red-900/30">
          <MoveUp className="text-red-500" />
        </div>
      ),
      isLoading: latestTransactionsQuery.isLoading,
      isError: latestTransactionsQuery.isError,
      amount: latestTransactionsQuery.data?.latestExpense?.amount ?? 0,
      currency,
    },
  ];

  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 lg:grid-rows-3 gap-4 max-w-7xl">
      {data.map((item) => (
        <Data
          className={
            item.name === "Total Balance" ? "lg:row-span-3 lg:col-span-3" : "lg:col-span-2"
          }
          key={item.name}
          data={item}
        />
      ))}
    </section>
  );
}
