import getHighestExpenseCategory from "@/api/users/analytics/expenses/getHighestExpenseCategory";
import getTotalExpensesByMonth from "@/api/users/analytics/expenses/getTotalExpensesByMonth";
import useFetchCurrentMonthIncome from "@/hooks/data/useFetchCurrentMonthIncome";
import useUserPreferences from "@/hooks/users/useUserPreferences";
import { useQuery } from "@tanstack/react-query";
import { ChartPie, MoveUp, Percent } from "lucide-react";
import { OverallDataType } from "../Overall";
import Data from "../Overall/Data";
import calculateSaveRate from "./calculateSaveRate";
import { useTranslation } from "react-i18next";

const now = new Date();
const currentMonth = now.getMonth() + 1; // 1-indexed
const currentYear = now.getFullYear();

export default function ExpensesOverallContainer() {
  const { t } = useTranslation();
  const currency = useUserPreferences().data?.preferences?.currency ?? "AUD";
  const totalIncome = useFetchCurrentMonthIncome({
    month: currentMonth,
    year: currentYear,
  });

  const totalExpenseQuery = useQuery({
    queryKey: ["totalIncomeQuery"],
    queryFn: () =>
      getTotalExpensesByMonth({
        month: currentMonth,
        year: currentYear,
      }),
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const highestExpenseQuery = useQuery({
    queryKey: ["highestExpense"],
    queryFn: () =>
      getHighestExpenseCategory({
        month: currentMonth,
        year: currentYear,
      }),
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const income = totalIncome.data?.totalCurrentMonthIncome.totalIncome ?? 0;
  const expense = totalExpenseQuery.data?.totalCurrentMonthExpenses.totalExpensesAmount ?? 0;
  const saveRate = calculateSaveRate(income, expense);

  const placeholderData: OverallDataType[] = [
    {
      name: t("details.expenses"),
      subtitle: t("chartDetails.thisMonth"),
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-red-100 dark:bg-red-900/30">
          <MoveUp className="text-red-500" />
        </div>
      ),
      isLoading: totalExpenseQuery.isLoading,
      isError: totalExpenseQuery.isError,
      amount: totalExpenseQuery.data?.totalCurrentMonthExpenses.totalExpensesAmount ?? 0,
      currency,
    },
    {
      name: t("chartDetails.highestCategory"),
      subtitle: highestExpenseQuery.data?.categoryName ?? "",
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-purple-100 dark:bg-purple-900/30">
          <ChartPie className="text-purple-600" />
        </div>
      ),
      isLoading: highestExpenseQuery.isLoading,
      isError: highestExpenseQuery.isError,
      amount: highestExpenseQuery.data?.highestExpenseCategoryAmount ?? 0,
      currency,
    },
    {
      name: t("chartDetails.saveRate"),
      subtitle:
        saveRate == null || Number.isNaN(saveRate)
          ? t("chartDetails.noIncomeRecorded")
          : t("chartDetails.expenseRatio"),
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-yellow-100 dark:bg-yellow-900/30">
          <Percent className="text-yellow-600" />
        </div>
      ),
      isLoading: totalIncome.isLoading || totalExpenseQuery.isLoading,
      isError: false,
      amount: saveRate ?? 0,
      currency,
    },
  ];
  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-7xl">
      {placeholderData.map((data) => {
        return <Data key={data.name} data={data} />;
      })}
    </section>
  );
}
