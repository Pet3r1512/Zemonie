import prisma from "@/lib/prisma";

const PROCESSING_TIMEOUT_MS = 15 * 60 * 1000;

function getCalendarMonthRange(date: Date) {
  const startDate = new Date(date.getFullYear(), date.getMonth(), 1, 0, 0, 0, 0);
  const endDate = new Date(date.getFullYear(), date.getMonth() + 1, 0, 12, 0, 0, 0);
  return { startDate, endDate };
}

function getFirstOfNextMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 1, 0, 0, 0, 0);
}

export async function processRecurringBudgets() {
  const now = new Date();
  const recoveryCutoff = new Date(now.getTime() - PROCESSING_TIMEOUT_MS);
  const dueJobs = await prisma.pendingBudget.findMany({
    where: {
      scheduledAt: { lte: now },
      OR: [
        { status: "PENDING" },
        { status: "PROCESSING", processingAt: null },
        { status: "PROCESSING", processingAt: { lte: recoveryCutoff } },
      ],
    },
    include: { budget: true },
  });

  let processed = 0;

  for (const job of dueJobs) {
    const leaseToken = crypto.randomUUID();
    const claim = await prisma.pendingBudget.updateMany({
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
        const { startDate, endDate } = getCalendarMonthRange(job.scheduledAt);
        const newBudget = await tx.budget.create({
          data: {
            userId: job.budget.userId,
            categoryId: job.budget.categoryId,
            name: job.budget.name,
            amount: job.budget.amount,
            currency: job.budget.currency,
            duration: job.budget.duration,
            isRecurring: true,
            startDate,
            endDate,
            parentBudgetId: job.budget.parentBudgetId ?? job.budget.id,
          },
        });

        await tx.pendingBudget.create({
          data: {
            userId: job.userId,
            budgetId: newBudget.id,
            scheduledAt: getFirstOfNextMonth(job.scheduledAt),
          },
        });

        const completion = await tx.pendingBudget.updateMany({
          where: { id: job.id, status: "PROCESSING", leaseToken },
          data: {
            status: "COMPLETED",
            processedAt: now,
            processingAt: null,
            leaseToken: null,
          },
        });

        if (completion.count !== 1) throw new Error("Recurring budget lease lost");
      });
      processed += 1;
    } catch (err) {
      await prisma.pendingBudget.updateMany({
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
