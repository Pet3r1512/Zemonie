import getIncomeBreakdown from "@/api/dashboard/charts/IncomeBreakdown";
import getSpendingByCategory from "@/api/dashboard/charts/SpendingByCategory";
import getLast7DaysExpenses from "@/api/users/analytics/expenses/getLast7DayExpenses";
import useFetchCurrentMonthExpenses from "@/hooks/data/useFetchCurrentMonthExpense";
import useFetchCurrentMonthIncome from "@/hooks/data/useFetchCurrentMonthIncome";
import { useQuery } from "@tanstack/react-query";
import { CurrentMonthIncomeExpenseChart } from "./CurrentMonthIncomeExpenseChart";
import { IncomeBreakdown } from "./IncomeBreakdown";
// import Last7DaysSpendings from "./Last7DaysSpendings";
import { SpendingByCategory } from "./SpendingByCategory";
import Last7DaysSpendings from "./Last7DaysSpendings";
import { useIsMobile } from "@/hooks/useMobile";

const now = new Date();
const currentMonth = now.getMonth() + 1;
const currentMonthShorten = now.toLocaleString("default", { month: "short" });
const currentYear = now.getFullYear();

export default function Charts() {
  const isMobile = useIsMobile();
  const totalIncomeQuery = useFetchCurrentMonthIncome({
    month: currentMonth,
    year: currentYear,
  });

  const totalExpensesQuery = useFetchCurrentMonthExpenses({
    month: currentMonth,
    year: currentYear,
  });

  const spendingByCategoryQuery = useQuery({
    queryKey: ["spendingByCategory", currentMonth, currentYear],
    queryFn: () => getSpendingByCategory({ month: currentMonth, year: currentYear }),
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const incomeBreakdownQuery = useQuery({
    queryKey: ["incomeBreakdown", currentMonth, currentYear],
    queryFn: () => getIncomeBreakdown({ month: currentMonth, year: currentYear }),
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const spendingByLast7Days = useQuery({
    queryKey: ["last7DaysExpenses"],
    queryFn: () => getLast7DaysExpenses(),
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  return (
    <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <SpendingByCategory data={spendingByCategoryQuery.data?.spendingByCategory} />
      <IncomeBreakdown data={incomeBreakdownQuery.data?.incomeBreakdown} />
      <CurrentMonthIncomeExpenseChart
        chartData={[
          {
            month: currentMonthShorten + " " + currentYear,
            income: totalIncomeQuery.data?.totalCurrentMonthIncome.totalIncome,
            expenses: totalExpensesQuery.data?.totalCurrentMonthExpenses.totalExpensesAmount,
          },
        ]}
      />
      {isMobile && <Last7DaysSpendings chartData={spendingByLast7Days.data ?? []} />}
    </section>
  );
}
