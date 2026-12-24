-- CreateEnum
CREATE TYPE "TransactionType" AS ENUM ('STANDARD', 'OPENING_BALANCE', 'TRANSFER');

-- CreateEnum
CREATE TYPE "TransferType" AS ENUM ('IN', 'OUT');

-- CreateTable
CREATE TABLE "Card" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bankName" TEXT,
    "description" TEXT,
    "color" TEXT NOT NULL,
    "currency" "SupportedCurrency" NOT NULL DEFAULT 'AUD',
    "isMain" BOOLEAN NOT NULL DEFAULT false,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Card_pkey" PRIMARY KEY ("id")
);

-- AddCardColumnsToTransaction
-- cardId is nullable as an intermediate state: existing transactions have no card yet.
-- FEAT-095 backfills a default card per user and assigns every transaction to it;
-- a follow-up migration then sets cardId NOT NULL.
ALTER TABLE "Transaction" ADD COLUMN "cardId" TEXT;
ALTER TABLE "Transaction" ADD COLUMN "type" "TransactionType" NOT NULL DEFAULT 'STANDARD';
ALTER TABLE "Transaction" ADD COLUMN "transferGroupId" TEXT;
ALTER TABLE "Transaction" ADD COLUMN "transferType" "TransferType";
ALTER TABLE "Transaction" ADD COLUMN "transferPeerId" TEXT;

-- AddForeignKeys
ALTER TABLE "Card" ADD CONSTRAINT "Card_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "Card"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_transferPeerId_fkey" FOREIGN KEY ("transferPeerId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndexes
CREATE INDEX "Card_userId_isArchived_idx" ON "Card"("userId", "isArchived");

CREATE UNIQUE INDEX "Transaction_transferPeerId_key" ON "Transaction"("transferPeerId");

CREATE INDEX "Transaction_transferGroupId_idx" ON "Transaction"("transferGroupId");

CREATE INDEX "Transaction_cardId_createdAt_idx" ON "Transaction"("cardId", "createdAt");

CREATE INDEX "Transaction_userId_type_idx" ON "Transaction"("userId", "type");

-- DB protection: at most one active (non-archived) main card per user
CREATE UNIQUE INDEX "Card_one_active_main_per_user"
ON "Card"("userId")
WHERE "isMain" = true AND "isArchived" = false;

-- Guard: an archived card cannot be the main card
ALTER TABLE "Card" ADD CONSTRAINT "Card_archived_not_main"
CHECK (NOT ("isArchived" = true AND "isMain" = true));
