import { Currency } from "@/api/users/createBalance";
import { ExpandableCard } from "@/components/ui/aceternity/ExpandableCard";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import dailySummary from "@/helpers/dailySummary";
import { formatCurrency } from "@/helpers/formatCurrency";
import ParseISOStringDate from "@/helpers/parseISOStringData";
import groupTransactions from "@/lib/groupTransactions";
import { useTranslation } from "react-i18next";

export type TransactionInfo = {
  id: string;
  userId: string;
  categoryId?: number;
  amount: number;
  currency: Currency;
  createdAt: string;
  description: string;
  parentTransactionId?: string;
  type?: string;
};

export default function ListByDate({
  transactions = [],
  lastElementRef,
  onSave,
}: {
  transactions?: TransactionInfo[];
  lastElementRef?: (node: HTMLDivElement | null) => void;
  onSave?: (transaction: TransactionInfo) => void;
}) {
  const { t } = useTranslation();
  const groupedByDate = groupTransactions(transactions);

  if (Object.keys(groupedByDate).length === 0) {
    return (
      <div className="text-gray-500 dark:text-gray-400">{t("transactions.noTransactions")}</div>
    );
  }

  const sortedEntries = Object.entries(groupedByDate).toSorted(
    ([a], [b]) => new Date(b).getTime() - new Date(a).getTime(),
  );

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const allTxs = sortedEntries.flatMap(([_, txs]) => txs);
  const lastTxId = allTxs[allTxs.length - 1]?.id;

  return (
    <section data-testid="listbydate-container" className="space-y-6 min-h-0">
      {dailySummary(sortedEntries).map(([date, txs, dailyNet]) => (
        <div key={date} className="space-y-2 lg:space-y-4">
          <div className="px-3 py-2 rounded-[10px] bg-gray-50 font-semibold flex items-center justify-between text-sm dark:bg-white/8">
            <p>{ParseISOStringDate({ date: date })}</p>
            {txs.length > 1 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <p data-testid="daily-net" className="text-sm cursor-default">
                    {dailyNet > 0 && (
                      <span className="text-green-500/90">
                        {formatCurrency(dailyNet, txs[0].currency)}
                      </span>
                    )}
                    {dailyNet < 0 && (
                      <span className="text-red-500/90">
                        {formatCurrency(dailyNet, txs[0].currency)}
                      </span>
                    )}
                    {dailyNet === 0 && <span className=""></span>}
                  </p>
                </TooltipTrigger>
                <TooltipContent>{t("chartDetails.dailyNet")}</TooltipContent>
              </Tooltip>
            ) : null}
          </div>

          {txs.map((tx) => (
            <ExpandableCard
              key={tx.id}
              transaction={tx}
              lastElementRef={tx.id === lastTxId ? lastElementRef : undefined}
              onSave={onSave}
            />
          ))}
        </div>
      ))}
    </section>
  );
}
