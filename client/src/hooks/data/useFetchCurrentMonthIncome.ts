import getTotalIncomeByMonth from "@/api/users/analytics/income/getTotalIncomeByMonth";
import { useQuery } from "@tanstack/react-query";

export default function useFetchCurrentMonthIncome({
  month,
  year,
}: {
  month?: number;
  year?: number;
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["totalIncome", month, year],
    queryFn: () =>
      getTotalIncomeByMonth({
        month: month,
        year: year,
      }),
    refetchOnWindowFocus: false,
    staleTime: 3 * 60 * 1000,
    gcTime: 30 * 60 * 1000, // 30 mins
  });

  return { data, isLoading, isError };
}
