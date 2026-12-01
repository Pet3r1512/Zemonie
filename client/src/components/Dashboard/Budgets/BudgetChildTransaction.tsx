import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { ReceiptText } from "lucide-react";

export default function BudgetChildTransactions({
  budgetTransactions,
}: {
  budgetTransactions: [
    {
      categoryId: number;
      amount: string;
    },
  ];
}) {
  return (
    <Drawer>
      <DrawerTrigger asChild>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label="View budget transactions"
          title="View budget transactions"
          onClick={(event) => event.stopPropagation()}
        >
          <ReceiptText className="size-4" aria-hidden="true" />
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Budget Breakdown</DrawerTitle>
          <DrawerDescription>All transactions belonged to this Budget</DrawerDescription>
        </DrawerHeader>
        <div className="p-4">
          {budgetTransactions !== undefined ? (
            budgetTransactions.map((transaction, idx) => {
              return (
                <div key={idx}>
                  <div>{transaction.categoryId}</div>
                  <div>{transaction.amount}</div>
                </div>
              );
            })
          ) : (
            <>No Transaction</>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
