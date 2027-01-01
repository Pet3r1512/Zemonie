import updateTransaction from "@/api/users/transactions/updateTransaction";
import { Skeleton } from "@/components/ui/skeleton";
import useFetchTransactions from "@/hooks/useFetchTransactions";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import ListByDate, { TransactionInfo } from "./ListByDate";

export interface TransactionsTableProps {
  userId: string | undefined;
}

export default function TransactionsTable({ userId }: TransactionsTableProps) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();

  const mutation = useMutation({
    mutationFn: (credentials: TransactionInfo) => updateTransaction({ credentials }),
    onSuccess: () => {
      toast.success(t("transactions.transactionUpdated"));
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["balance"] });
      queryClient.invalidateQueries({ queryKey: ["totalIncome"] });
      queryClient.invalidateQueries({ queryKey: ["totalExpenses"] });
      queryClient.invalidateQueries({ queryKey: ["spendingByCategory"] });
      queryClient.invalidateQueries({ queryKey: ["latestTransactions"] });
    },
    onError: (error) => {
      toast.error(error?.message ?? t("transactions.failedToUpdate"));
    },
  });
  const observer = useRef<IntersectionObserver | null>(null);

  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading, isError, error } =
    useFetchTransactions({ option: "all" });

  const lastElementRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (isLoading || isFetchingNextPage) return;

      if (observer.current) observer.current.disconnect();

      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasNextPage) {
          fetchNextPage();
        }
      });

      if (node) observer.current.observe(node);
    },
    [isLoading, isFetchingNextPage, hasNextPage, fetchNextPage],
  );

  const allTransactions: TransactionInfo[] = data?.pages.flatMap((page) => page.transactions) ?? [];

  if (!userId) return null;
  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="bg-gray-200 p-1.5 rounded-lg dark:bg-white/8"></Skeleton>
        <Skeleton className="rounded-[14px] px-2.5 py-3 bg-gray-200 flex items-center gap-x-5 h-20 dark:bg-white/8"></Skeleton>
      </div>
    );
  }
  if (isError) {
    return <div>{(error as Error).message || t("transactions.failedToLoad")}</div>;
  }

  if (allTransactions.length === 0) {
    return (
      <p className="lg:text-lg italic text-gray-500 dark:text-gray-400">
        {t("overall.noTransactions")}
      </p>
    );
  }

  const handleSave = (updatedTransaction: TransactionInfo) => {
    mutation.mutate(updatedTransaction);
  };

  return (
    <ListByDate
      lastElementRef={lastElementRef}
      transactions={allTransactions}
      onSave={handleSave}
    />
  );
}
