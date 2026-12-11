import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useFetchCurrentMonthIncome from "./useFetchCurrentMonthIncome";

const { getTotalIncomeByMonth } = vi.hoisted(() => ({
  getTotalIncomeByMonth: vi.fn(),
}));

vi.mock("@/api/users/analytics/income/getTotalIncomeByMonth", () => ({
  default: getTotalIncomeByMonth,
}));

describe("useFetchCurrentMonthIncome", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(() => {
    queryClient.clear();
  });

  const renderIncomeQuery = () =>
    renderHook(() => useFetchCurrentMonthIncome({ month: 6, year: 2026 }), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

  it("loads income for the requested month and stores it in the cache", async () => {
    const income = { success: true, totalCurrentMonthIncome: 1250 };
    getTotalIncomeByMonth.mockResolvedValue(income);

    const { result } = renderIncomeQuery();

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data).toEqual(income));

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isError).toBe(false);
    expect(getTotalIncomeByMonth).toHaveBeenCalledWith({ month: 6, year: 2026 });
    expect(queryClient.getQueryData(["totalIncome", 6, 2026])).toEqual(income);
  });

  it("keeps income caches separate when the requested month changes", async () => {
    getTotalIncomeByMonth
      .mockResolvedValueOnce({ success: true, totalCurrentMonthIncome: 1000 })
      .mockResolvedValueOnce({ success: true, totalCurrentMonthIncome: 1400 });

    const { result, rerender } = renderHook(
      ({ month, year }: { month: number; year: number }) =>
        useFetchCurrentMonthIncome({ month, year }),
      {
        initialProps: { month: 6, year: 2026 },
        wrapper: ({ children }) => (
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
      },
    );

    await waitFor(() =>
      expect(result.current.data).toEqual({
        success: true,
        totalCurrentMonthIncome: 1000,
      }),
    );
    rerender({ month: 7, year: 2026 });

    await waitFor(() =>
      expect(result.current.data).toEqual({
        success: true,
        totalCurrentMonthIncome: 1400,
      }),
    );
    expect(getTotalIncomeByMonth).toHaveBeenNthCalledWith(2, { month: 7, year: 2026 });
    expect(queryClient.getQueryData(["totalIncome", 6, 2026])).toEqual({
      success: true,
      totalCurrentMonthIncome: 1000,
    });
    expect(queryClient.getQueryData(["totalIncome", 7, 2026])).toEqual({
      success: true,
      totalCurrentMonthIncome: 1400,
    });
  });

  it("exposes an error when the income request fails", async () => {
    getTotalIncomeByMonth.mockRejectedValue(new Error("Income request failed"));

    const { result } = renderIncomeQuery();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
  });

  it("refetches the active income query when its cache is invalidated", async () => {
    getTotalIncomeByMonth
      .mockResolvedValueOnce({ success: true, totalCurrentMonthIncome: 1000 })
      .mockResolvedValueOnce({ success: true, totalCurrentMonthIncome: 1400 });

    const { result } = renderIncomeQuery();
    await waitFor(() =>
      expect(result.current.data).toEqual({
        success: true,
        totalCurrentMonthIncome: 1000,
      }),
    );

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["totalIncome"] });
    });

    await waitFor(() =>
      expect(result.current.data).toEqual({
        success: true,
        totalCurrentMonthIncome: 1400,
      }),
    );
    expect(getTotalIncomeByMonth).toHaveBeenCalledTimes(2);
  });
});
