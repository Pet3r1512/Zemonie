"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { formatChartDate, formatChartTooltip } from "@/helpers/userTimezone";
import { formatCurrency } from "@/helpers/formatCurrency";
import useUserPreferences from "@/hooks/users/useUserPreferences";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/useMobile";
import { useTranslation } from "react-i18next";

export const description = "A bar chart";

type Last7DaysExpensesChartType = Array<{
  date: string;
  amount: number;
}>;

const chartConfig = {
  amount: {
    label: "Spending",
    color: "#ff7900",
  },
} satisfies ChartConfig;

function formatDate(dateStr: string) {
  return formatChartTooltip(dateStr);
}

export default function Last7DaysSpendings({
  chartData,
  className,
}: {
  chartData: Last7DaysExpensesChartType;
  className?: string;
}) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const currency = useUserPreferences().data?.preferences?.currency ?? "AUD";

  return (
    <Card className={cn("shadow-sm hover:shadow-md transition-shadow duration-200", className)}>
      {isMobile && (
        <CardHeader>
          <CardTitle className="text-xs mx-auto">{t("charts.last7Days")}</CardTitle>
        </CardHeader>
      )}
      <CardContent className="px-0 lg:px-6">
        <ChartContainer className="w-full!" config={chartConfig}>
          <BarChart
            className="w-full"
            accessibilityLayer
            data={chartData}
            margin={{ left: 0, right: 20, top: 5, bottom: 5 }}
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="date"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              tickFormatter={(value) => formatChartDate(value)}
            />
            <YAxis width={45} />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  hideLabel
                  valueFormatter={(value) => formatCurrency(value, currency)}
                />
              }
              labelFormatter={(value) => formatDate(value)}
            />
            <Bar dataKey="amount" fill="var(--color-amount)" radius={8} />
          </BarChart>
        </ChartContainer>
      </CardContent>
      {!isMobile && (
        <CardFooter>
          <CardTitle className="text-xs mx-auto">{t("charts.last7Days")}</CardTitle>
        </CardFooter>
      )}
    </Card>
  );
}
