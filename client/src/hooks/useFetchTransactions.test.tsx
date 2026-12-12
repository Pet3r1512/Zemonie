import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useFetchTransactions from "./useFetchTransactions";

const { getTransactions } = vi.hoisted(() => ({
  getTransactions: vi.fn(),
}));

vi.mock("@/api/users/transactions/getTransactions", () => ({
  default: getTransactions,
}));

describe("useFetchTransactions", () => {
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

  const renderTransactionsQuery = (option?: "all" | "onlyIncome" | "onlyExpense") =>
    renderHook(() => useFetchTransactions({ option }), {
      wrapper: ({ children }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

  it("loads the first page without a type filter by default", async () => {
    const page = { transactions: [{ id: "tx-1" }], hasMore: true };
    getTransactions.mockResolvedValue({ success: true, transactions: page });

    const { result } = renderTransactionsQuery();

    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data?.pages).toEqual([page]));

    expect(getTransactions).toHaveBeenCalledWith({ page: 1 });
    expect(result.current.hasNextPage).toBe(true);
    expect(result.current.isLoading).toBe(false);
    expect(queryClient.getQueryData(["transactions", "all"])).toEqual({
      pageParams: [1],
      pages: [page],
    });
  });

  it.each([
    { option: "onlyIncome" as const, type: "INCOME" },
    { option: "onlyExpense" as const, type: "EXPENSE" },
  ])("maps $option to the $type API filter and cache key", async ({ option, type }) => {
    const page = { transactions: [], hasMore: false };
    getTransactions.mockResolvedValue({ success: true, transactions: page });

    const { result } = renderTransactionsQuery(option);

    await waitFor(() => expect(result.current.data?.pages).toEqual([page]));
    expect(getTransactions).toHaveBeenCalledWith({ page: 1, type });
    expect(queryClient.getQueryData(["transactions", type])).toEqual({
      pageParams: [1],
      pages: [page],
    });
    expect(result.current.hasNextPage).toBe(false);
  });

  it("fetches the next page until the API reports no more results", async () => {
    const firstPage = { transactions: [{ id: "tx-1" }], hasMore: true };
    const secondPage = { transactions: [{ id: "tx-2" }], hasMore: false };
    getTransactions
      .mockResolvedValueOnce({ success: true, transactions: firstPage })
      .mockResolvedValueOnce({ success: true, transactions: secondPage });

    const { result } = renderTransactionsQuery();
    await waitFor(() => expect(result.current.data?.pages).toEqual([firstPage]));

    await act(async () => {
      await result.current.fetchNextPage();
    });

    await waitFor(() => expect(result.current.data?.pages).toEqual([firstPage, secondPage]));
    expect(getTransactions).toHaveBeenNthCalledWith(2, { page: 2 });
    expect(result.current.hasNextPage).toBe(false);
    expect(result.current.isFetchingNextPage).toBe(false);
  });

  it("exposes the original request error", async () => {
    const error = new Error("Transactions request failed");
    getTransactions.mockRejectedValue(error);

    const { result } = renderTransactionsQuery();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(error);
    expect(result.current.data).toBeUndefined();
  });

  it("refetches transaction queries when their shared cache prefix is invalidated", async () => {
    const firstPage = { transactions: [{ id: "tx-1" }], hasMore: false };
    const refreshedPage = { transactions: [{ id: "tx-2" }], hasMore: false };
    getTransactions
      .mockResolvedValueOnce({ success: true, transactions: firstPage })
      .mockResolvedValueOnce({ success: true, transactions: refreshedPage });

    const { result } = renderTransactionsQuery("onlyIncome");
    await waitFor(() => expect(result.current.data?.pages).toEqual([firstPage]));

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ["transactions"] });
    });

    await waitFor(() => expect(result.current.data?.pages).toEqual([refreshedPage]));
    expect(getTransactions).toHaveBeenCalledTimes(2);
    expect(getTransactions).toHaveBeenLastCalledWith({ page: 1, type: "INCOME" });
  });
});
