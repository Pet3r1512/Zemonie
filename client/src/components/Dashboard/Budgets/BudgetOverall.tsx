import useUserPreferences from "@/hooks/users/useUserPreferences";
import { OverallDataType } from "../Overall";
import { Crosshair, HandCoins, TrendingUp } from "lucide-react";
import Data from "../Overall/Data";
import { useTranslation } from "react-i18next";

export default function BudgetOverall() {
  const currency = useUserPreferences().data?.preferences?.currency ?? "AUD";
  const { t } = useTranslation();

  const budgetOverallData: OverallDataType[] = [
    {
      name: t("budgets.totalBudget"),
      subtitle: t("budgets.monthlyAllocation"),
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-blue-100 dark:bg-blue-900/30">
          <Crosshair className="text-blue-500" />
        </div>
      ),
      isLoading: false,
      isError: false,
      amount: 3200.0,
      currency,
    },
    {
      name: t("budgets.totalSpent"),
      subtitle: "72% of budget",
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-red-100 dark:bg-red-900/30">
          <TrendingUp className="text-red-500" />
        </div>
      ),
      isLoading: false,
      isError: false,
      amount: 2310.0,
      currency,
    },
    {
      name: t("budgets.remaining"),
      subtitle: t("budgets.availableToSpend"),
      icon: (
        <div className="flex items-center justify-center rounded-full p-2.5 bg-lime-100 dark:bg-lime-900/30">
          <HandCoins className="text-lime-500" />
        </div>
      ),
      isLoading: false,
      isError: false,
      amount: 3200.0,
      currency,
    },
  ];
  return (
    <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-7xl">
      {budgetOverallData.map((data) => {
        return <Data key={data.name} data={data} />;
      })}
    </section>
  );
}
