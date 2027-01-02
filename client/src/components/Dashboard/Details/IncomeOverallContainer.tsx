import getHighestIncomeOfMonth from "@/api/users/analytics/income/getHighestIncomeOfMonth";
import getIncomeGrowth from "@/api/users/analytics/income/getIncomeGrowth";
import useFetchCurrentMonthIncome from "@/hooks/data/useFetchCurrentMonthIncome";
import useUserPreferences from "@/hooks/users/useUserPreferences";
import { useQuery } from "@tanstack/react-query";
import { ChartNoAxesCombined, Crown, MoveDown } from "lucide-react";
import { OverallDataType } from "../Overall";
import Data from "../Overall/Data";
import { useTranslation } from "react-i18next";

const now = new Date();
const currentMonth = now.getMonth() + 1; // 1-indexed
const currentYear = now.getFullYear();

export default function IncomeOverallContainer() {
  const { t } = useTranslation();
  const currency = useUserPreferences().data?.preferences?.currency ?? "AUD";
  const totalIncomeQuery = useFetchCurrentMonthIncome({
    month: currentMonth,
    year: currentYear,
  });

  const highestIncomeOfMonth = useQuery({
    queryKey: ["highestIncomeOfMonth"],
    queryFn: () =>
      getHighestIncomeOfMonth({
        month: currentMonth,
        year: currentYear,
      }),
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const incomeGrowthRate = useQuery({
    queryKey: ["incomeRate"],
    queryFn: () => getIncomeGrowth(),
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const highestTransaction = highestIncomeOfMonth.data?.highestIncomeOfMonth?.highestIncome;

  const placeholderData: OverallDataType[] = [
    {
      name: t("chartDetails.totalIncome"),
      subtitle: t("chartDetails.thisMonth"),
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-green-100 dark:bg-green-900/30">
          <MoveDown className="text-green-500" />
        </div>
      ),
      isLoading: totalIncomeQuery.isLoading,
      isError: totalIncomeQuery.isError,
      amount: totalIncomeQuery.data?.totalCurrentMonthIncome?.totalIncome ?? 0,
      currency,
    },
    {
      name: t("chartDetails.highestIncomeSource"),
      subtitle: highestIncomeOfMonth.isLoading
        ? ""
        : (highestTransaction?.category ?? t("chartDetails.nA")),
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-yellow-100 dark:bg-yellow-900/30">
          <Crown className="text-yellow-600" />
        </div>
      ),
      isLoading: highestIncomeOfMonth.isLoading,
      isError: highestIncomeOfMonth.isError,
      amount: highestTransaction?.amount ?? 0,
      currency,
    },
    {
      name: t("chartDetails.incomeGrowth"),
      subtitle: t("chartDetails.vsLastMonth"),
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-purple-100 dark:bg-purple-900/30">
          <ChartNoAxesCombined className="text-purple-600" />
        </div>
      ),
      isLoading: false,
      isError: false,
      amount: incomeGrowthRate.data?.incomeGrowthRate.growthRate,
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
