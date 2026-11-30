import categoryColorDictionary from "@/types/CategoryDict";
import TAILWIND_TO_HEX from "@/types/Tailwind2Hex";
import { CategoryBreakdown, type CategoryBreakdownEntry } from "./SpendingByCategory";

type IncomeCategoryEntry = {
  _sum: { amount: number };
  categoryId: number;
};

type IncomeBreakdownProps = {
  data: { incomeCategorySummary: IncomeCategoryEntry[] } | undefined;
};

export function IncomeBreakdown({ data }: IncomeBreakdownProps) {
  const summary = data?.incomeCategorySummary ?? [];
  const chartData: CategoryBreakdownEntry[] = summary.map((entry) => {
    const dict = categoryColorDictionary[String(entry.categoryId)];
    const tailwindClass = dict?.color ?? "";
    return {
      name: dict?.name ?? `Category ${entry.categoryId}`,
      // oxlint-disable-next-line no-underscore-dangle
      value: Number(entry._sum.amount),
      fill: TAILWIND_TO_HEX[tailwindClass] ?? "hsl(var(--chart-1))",
      categoryId: entry.categoryId,
    };
  });

  return (
    <CategoryBreakdown
      title="Income breakdown"
      emptyMessage="No income this month"
      data={chartData}
    />
  );
}
