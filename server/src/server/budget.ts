import z from "zod";
import { authenticatedProcedure, router } from "./tRPC";
import prisma from "@/lib/prisma";
import { readAmount, readDescription, writeAmount } from "@/lib/crypto";
import { TRPCError } from "@trpc/server";
import {
  DEFAULT_TIME_ZONE,
  getMonthRange,
  getYearMonth,
  isValidTimeZone,
} from "@/helpers/serverTimeZone";
import amountSchema from "@/lib/amountSchema";

export const budgetRouter = router({
  createBudget: authenticatedProcedure
    .input(
      z.object({
        categoryId: z.number().optional(),
        budgetName: z.string().optional(),
        amount: amountSchema,
        isRecurring: z.boolean(),
        timeZone: z.string().refine(isValidTimeZone).default(DEFAULT_TIME_ZONE),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.userId;
      const { categoryId, budgetName, amount, isRecurring, timeZone } = input;

      const now = new Date();
      const { year, month } = getYearMonth(now, timeZone);
      const { start: startDate, end: startOfNextMonth } = getMonthRange(year, month, timeZone);
      const endDate = new Date(startOfNextMonth.getTime() - 1); // last instant of the month

      const newBudget = await prisma.budget.create({
        data: {
          userId,
          categoryId,
          name: budgetName,
          amount: await writeAmount(amount),
          isRecurring,
          startDate,
          endDate,
        },
      });

      if (isRecurring) {
        const scheduledAt = startOfNextMonth;
        await prisma.pendingBudget.create({
          data: {
            userId,
            budgetId: newBudget.id,
            scheduledAt,
          },
        });
      }

      return { budget: newBudget };
    }),
  getBudgets: authenticatedProcedure
    .input(
      z
        .object({
          timeZone: z.string().refine(isValidTimeZone).default(DEFAULT_TIME_ZONE),
        })
        .optional(),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.userId;
      const timeZone = input?.timeZone ?? DEFAULT_TIME_ZONE;
      const { year, month } = getYearMonth(new Date(), timeZone);
      const { start: startOfMonth, end: startOfNextMonth } = getMonthRange(year, month, timeZone);

      const budgets = await prisma.budget.findMany({
        where: {
          userId,
          endDate: { gte: startOfMonth },
        },
      });

      const budgetRanges = budgets.map((budget) => ({
        createdAt: { gte: budget.startDate, lte: budget.endDate },
      }));

      const [currentMonthTransactions, transactions] = await Promise.all([
        prisma.transaction.findMany({
          where: {
            userId,
            createdAt: { gte: startOfMonth, lt: startOfNextMonth },
          },
        }),
        budgetRanges.length > 0
          ? prisma.transaction.findMany({
              where: {
                userId,
                OR: budgetRanges,
              },
            })
          : Promise.resolve([]),
      ]);

      // Group by categoryId and sum decrypted amounts for the current month.
      const totalMap = new Map<number, number>();
      for (const tx of currentMonthTransactions) {
        if (tx.categoryId == null) continue;
        const current = totalMap.get(tx.categoryId) ?? 0;
        totalMap.set(tx.categoryId, current + (await readAmount(tx.amount)));
      }

      const result = await Promise.all(
        budgets.map(async (budget) => ({
          ...budget,
          amount: await readAmount(budget.amount),
          spentAmount: budget.categoryId != null ? (totalMap.get(budget.categoryId) ?? 0) : 0,
        })),
      );

      const decryptedTransactions = await Promise.all(
        transactions.map(async (transaction) => ({
          ...transaction,
          amount: await readAmount(transaction.amount),
          description: await readDescription(transaction.description),
        })),
      );

      return { budgets: result, transactions: decryptedTransactions };
    }),
  updateBudget: authenticatedProcedure
    .input(
      z.object({
        id: z.string(),
        categoryId: z.number().optional(),
        budgetName: z.string().optional(),
        amount: amountSchema,
        isRecurring: z.boolean(),
        timeZone: z.string().refine(isValidTimeZone).default(DEFAULT_TIME_ZONE),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.userId;
      const { id, categoryId, budgetName, amount, isRecurring, timeZone } = input;

      const currBudget = await prisma.budget.findUnique({
        where: {
          id,
          userId,
        },
        include: {
          category: {
            select: { type: true },
          },
        },
      });

      if (!currBudget) throw new TRPCError({ code: "NOT_FOUND" });

      const updatedBudget = await prisma.budget.update({
        where: {
          id,
        },
        data: {
          categoryId,
          name: budgetName,
          amount: await writeAmount(amount),
          isRecurring,
        },
      });

      if (isRecurring && !currBudget.isRecurring) {
        const existingPending = await prisma.pendingBudget.findFirst({
          where: { budgetId: id, status: "PENDING" },
        });

        if (!existingPending) {
          const { year, month } = getYearMonth(new Date(), timeZone);
          const { end: scheduledAt } = getMonthRange(year, month, timeZone);
          await prisma.pendingBudget.create({
            data: {
              userId,
              budgetId: id,
              scheduledAt,
            },
          });
        }
      } else if (!isRecurring && currBudget.isRecurring) {
        await prisma.pendingBudget.deleteMany({
          where: { budgetId: id, status: "PENDING" },
        });
      }

      return { updatedBudget };
    }),
});
