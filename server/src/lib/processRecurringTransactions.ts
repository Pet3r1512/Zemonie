import getNextRecurrenceDate from "@/helpers/getNextRecurrenceDate";
import { readAmount, writeAmount } from "@/lib/crypto";
import lockUserBalanceUpdates from "@/lib/lockUserBalanceUpdates";
import prisma from "@/lib/prisma";

const PROCESSING_TIMEOUT_MS = 15 * 60 * 1000;

export async function processRecurringTransactions() {
  const now = new Date();
  const recoveryCutoff = new Date(now.getTime() - PROCESSING_TIMEOUT_MS);
  const dueJobs = await prisma.pendingTransaction.findMany({
    where: {
      scheduledAt: { lte: now },
      OR: [
        { status: "PENDING" },
        { status: "PROCESSING", processingAt: null },
        { status: "PROCESSING", processingAt: { lte: recoveryCutoff } },
      ],
    },
    include: { transaction: { include: { category: { select: { type: true } } } } },
  });

  let processed = 0;

  for (const job of dueJobs) {
    const leaseToken = crypto.randomUUID();
    const claim = await prisma.pendingTransaction.updateMany({
      where: {
        id: job.id,
        scheduledAt: { lte: now },
        OR: [
          { status: "PENDING" },
          { status: "PROCESSING", processingAt: null },
          { status: "PROCESSING", processingAt: { lte: recoveryCutoff } },
        ],
      },
      data: { status: "PROCESSING", processingAt: now, leaseToken },
    });

    if (claim.count === 0) continue;

    try {
      await prisma.$transaction(async (tx) => {
        await lockUserBalanceUpdates(tx, job.userId);

        const anchorDay = job.transaction.recurringDay ?? job.transaction.createdAt.getDate();
        const baseDate = new Date(
          job.scheduledAt.getFullYear(),
          job.scheduledAt.getMonth(),
          anchorDay,
        );
        const newTransaction = await tx.transaction.create({
          data: {
            userId: job.transaction.userId,
            categoryId: job.transaction.categoryId,
            amount: job.transaction.amount,
            currency: job.transaction.currency,
            description: job.transaction.description,
            isRecurring: true,
            recurringDay: anchorDay,
            parentTransactionId: job.transaction.parentTransactionId ?? job.transaction.id,
          },
        });

        const amount = await readAmount(job.transaction.amount);
        const delta = job.transaction.category?.type === "INCOME" ? amount : -amount;
        const balance = await tx.balance.findUnique({ where: { userId: job.userId } });
        const currentAmount = balance ? await readAmount(balance.amount) : 0;
        const nextAmount = currentAmount + delta;

        await tx.balance.upsert({
          where: { userId: job.userId },
          update: { amount: await writeAmount(nextAmount) },
          create: {
            userId: job.userId,
            amount: await writeAmount(delta),
            currency: job.transaction.currency,
          },
        });

        await tx.pendingTransaction.create({
          data: {
            userId: job.userId,
            transactionId: newTransaction.id,
            scheduledAt: getNextRecurrenceDate(baseDate, 1),
          },
        });

        const completion = await tx.pendingTransaction.updateMany({
          where: { id: job.id, status: "PROCESSING", leaseToken },
          data: {
            status: "COMPLETED",
            processedAt: now,
            processingAt: null,
            leaseToken: null,
          },
        });

        if (completion.count !== 1) throw new Error("Recurring transaction lease lost");
      });
      processed += 1;
    } catch (err) {
      await prisma.pendingTransaction.updateMany({
        where: { id: job.id, status: "PROCESSING", leaseToken },
        data: {
          status: "FAILED",
          failedAt: now,
          failReason: err instanceof Error ? err.message : "Unknown error",
          processingAt: null,
          leaseToken: null,
        },
      });
    }
  }

  return { processed };
}
