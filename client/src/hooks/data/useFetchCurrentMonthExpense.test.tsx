import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useFetchCurrentMonthExpenses from "./useFetchCurrentMonthExpense";

const { getTotalExpensesByMonth } = vi.hoisted(() => ({
  getTotalExpensesByMonth: vi.fn(),
}));

vi.mock("@/api/users/analytics/expenses/getTotalExpensesByMonth", () => ({
  default: getTotalExpensesByMonth,
}));

describe("useFetchCurrentMonthExpenses", () => {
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

  const renderExpenseQuery = () =>
    renderHook(() => useFetchCurrentMonthExpenses({ month: 6, year: 2026 }), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

  it("loads expenses for the requested month and stores them in the cache", async () => {
    const expenses = { totalCurrentMonthExpenses: 750 };
    getTotalExpensesByMonth.mockResolvedValue(expenses);

    const { result } = renderExpenseQuery();

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data).toEqual(expenses));

    expect(result.current.isLoading).toBe(false);
    expect(result.current.isError).toBe(false);
    expect(getTotalExpensesByMonth).toHaveBeenCalledWith({ month: 6, year: 2026 });
    expect(queryClient.getQueryData(["totalExpenses", 6, 2026])).toEqual(expenses);
  });

  it("keeps expense caches separate when the requested month changes", async () => {
    getTotalExpensesByMonth
      .mockResolvedValueOnce({ totalCurrentMonthExpenses: 500 })
      .mockResolvedValueOnce({ totalCurrentMonthExpenses: 650 });

    const { result, rerender } = renderHook(
      ({ month, year }: { month: number; year: number }) =>
        useFetchCurrentMonthExpenses({ month, year }),
      {
        initialProps: { month: 6, year: 2026 },
        wrapper: ({ children }) => (
          <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
        ),
      },
    );

    await waitFor(() => expect(result.current.data).toEqual({ totalCurrentMonthExpenses: 500 }));
    rerender({ month: 7, year: 2026 });

    await waitFor(() => expect(result.current.data).toEqual({ totalCurrentMonthExpenses: 650 }));
    expect(getTotalExpensesByMonth).toHaveBeenNthCalledWith(2, { month: 7, year: 2026 });
    expect(queryClient.getQueryData(["totalExpenses", 6, 2026])).toEqual({
      totalCurrentMonthExpenses: 500,
    });
    expect(queryClient.getQueryData(["totalExpenses", 7, 2026])).toEqual({
      totalCurrentMonthExpenses: 650,
    });
  });

  it("exposes an error when the expense request fails", async () => {
    getTotalExpensesByMonth.mockRejectedValue(new Error("Expense request failed"));

    const { result } = renderExpenseQuery();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
  });

  it("refetches the active expense query when its cache is invalidated", async () => {
    getTotalExpensesByMonth
      .mockResolvedValueOnce({ totalCurrentMonthExpenses: 500 })
      .mockResolvedValueOnce({ totalCurrentMonthExpenses: 650 });

    const { result } = renderExpenseQuery();
    await waitFor(() => expect(result.current.data).toEqual({ totalCurrentMonthExpenses: 500 }));

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["totalExpenses"] });
    });

    await waitFor(() => expect(result.current.data).toEqual({ totalCurrentMonthExpenses: 650 }));
    expect(getTotalExpensesByMonth).toHaveBeenCalledTimes(2);
  });
});
