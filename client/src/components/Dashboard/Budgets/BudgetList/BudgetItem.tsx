import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Eye, Repeat } from "lucide-react";
import { BudgetResponseType, BudgetTransactionType } from "./types";
import CalculateBudgetProgress from "@/helpers/calculateBudgetProgress";
import { formatCurrency } from "@/helpers/formatCurrency";
import { formatUserCalendarDate } from "@/helpers/userTimezone";
import useUserPreferences from "@/hooks/users/useUserPreferences";
import categoryColorDictionary from "@/types/CategoryDict";
import BudgetChildTransactions from "@/components/Dashboard/Budgets/BudgetChildTransaction";
import { Tooltip } from "@/components/ui/lightswind/tooltip";
import { useState } from "react";

export default function BudgetItem({
  budget,
  childTransactions,
  onViewDetails,
}: {
  budget: BudgetResponseType;
  childTransactions: BudgetTransactionType[];
  onViewDetails: () => void;
}) {
  const currency = useUserPreferences().data?.preferences?.currency ?? "AUD";
  const totalSpent = childTransactions
    .filter((transaction) => transaction.currency === currency)
    .reduce((total, transaction) => total + Math.abs(transaction.amount), 0);
  const currentCategory = categoryColorDictionary[budget.categoryId];
  const [breakdownTooltipOpen, setBreakdownTooltipOpen] = useState(false);
  const [breakdownDrawerOpen, setBreakdownDrawerOpen] = useState(false);

  return (
    <Card aria-label="budget-item" className="p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <article className="flex items-center gap-x-1.5">
            {currentCategory.icon}
            <p className={"font-display font-bold text-md md:text-lg"}>{currentCategory.name}</p>
          </article>
          <p className="text-xs md:text-sm text-gray-600 dark:text-[#b5b3b2]">
            End Date:{" "}
            <span className="font-semibold text-gray-900 dark:text-white">
              {formatUserCalendarDate(budget.endDate)}
            </span>
          </p>
          {budget.isRecurring && (
            <Badge
              variant="outline"
              className="text-green-500 dark:text-green-400 space-x-1 border-green-500 dark:border-green-400 w-fit"
            >
              <Repeat size={16} />
              <p className="text-xs md:text-sm">Recurring</p>
            </Badge>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Tooltip content="View Details" variant="default" side="top" asChild>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="View budget details"
              title="View budget details"
              onClick={(event) => {
                event.stopPropagation();
                onViewDetails();
              }}
            >
              <Eye className="size-4" aria-hidden="true" />
            </Button>
          </Tooltip>
          <Tooltip
            content="Transactions Breakdown"
            variant="default"
            side="top"
            disabled={breakdownDrawerOpen}
            open={breakdownTooltipOpen}
            onOpenChange={setBreakdownTooltipOpen}
            asChild
          >
            <BudgetChildTransactions
              budget={budget}
              budgetTransactions={childTransactions}
              spentAmount={totalSpent}
              currency={currency}
              onOpenChange={(open) => {
                setBreakdownDrawerOpen(open);
                if (open) setBreakdownTooltipOpen(false);
              }}
            />
          </Tooltip>
        </div>
      </div>
      <div className="w-full">
        <p></p>
        <Field className="w-full">
          <FieldLabel htmlFor="progress-upload">
            <span>{formatCurrency(totalSpent, currency)} spent</span>
            <span className="ms-auto">{formatCurrency(budget.amount, currency)}</span>
          </FieldLabel>
          <Progress
            value={CalculateBudgetProgress({ total: budget.amount, spent: totalSpent })}
            id="progress-upload"
            className="w-full"
          />
          <FieldLabel htmlFor="progress-upload">
            <span>{CalculateBudgetProgress({ total: budget.amount, spent: totalSpent })}%</span>
            {totalSpent > budget.amount ? (
              <span className="ms-auto text-red-500 dark:text-red-400">
                {formatCurrency(totalSpent - budget.amount, currency)} over budget
              </span>
            ) : (
              <span className="ms-auto text-green-500 dark:text-green-400">
                {formatCurrency(budget.amount - totalSpent, currency)} remaining
              </span>
            )}
          </FieldLabel>
        </Field>
      </div>
    </Card>
  );
}
