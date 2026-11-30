ALTER TABLE "PendingBudget" ADD COLUMN "processingAt" TIMESTAMP(3);
ALTER TABLE "PendingTransaction" ADD COLUMN "processingAt" TIMESTAMP(3);
