import prisma from "@/lib/prisma";
import { authenticatedProcedure, router } from "./tRPC";
import z from "zod";
import { SupportedCurrency } from "@prisma/client";
import { TRPCError } from "@trpc/server";
import { readAmount, readDescription, writeAmount, writeDescription } from "@/lib/crypto";
import lockUserBalanceUpdates from "@/lib/lockUserBalanceUpdates";
import getNextRecurrenceDate from "@/helpers/getNextRecurrenceDate";
import { DEFAULT_TIME_ZONE, getMonthRange, isValidTimeZone } from "@/helpers/serverTimeZone";
import amountSchema from "@/lib/amountSchema";

const timeZoneInput = z.string().refine(isValidTimeZone).default(DEFAULT_TIME_ZONE);

export const transactionsRouter = router({
  getTransactions: authenticatedProcedure
    .input(
      z.object({
        page: z.number().int().positive(),
        type: z.enum(["INCOME", "EXPENSE"]).optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const { page, type } = input;
      const userId = ctx.userId;

      const PAGE_SIZE = 10;

      const where: Record<string, unknown> = { userId };
      if (type) {
        where.category = { type };
      }

      const transactions = await prisma.transaction.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
        include: {
          category: true,
        },
      });

      const totalCount = await prisma.transaction.count({ where });

      return {
        transactions: await Promise.all(
          transactions.map(async (tx) => ({
            id: tx.id,
            userId: tx.userId,
            categoryId: tx.categoryId,
            amount: await readAmount(tx.amount),
            currency: tx.currency,
            description: await readDescription(tx.description),
            parentTransactionId: tx.parentTransactionId,
            type: tx.type,
            createdAt: tx.createdAt.toISOString(),
          })),
        ),
        hasMore: page * PAGE_SIZE < totalCount,
      };
    }),
  addTransaction: authenticatedProcedure
    .input(
      z.object({
        categoryId: z.number().optional(),
        amount: amountSchema,
        currency: z.enum(SupportedCurrency).optional(),
        description: z.string().max(100).optional(),
        isRecurring: z.boolean().optional(),
        createdAt: z.string().max(32).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.userId;
      const { categoryId, amount, currency, description, isRecurring, createdAt } = input;

      return prisma.$transaction(async (tx) => {
        await lockUserBalanceUpdates(tx, userId);

        const category = categoryId
          ? await tx.category.findFirst({
              where: {
                id: categoryId,
                OR: [{ userId }, { userId: null }],
              },
              select: { type: true },
            })
          : null;

        if (categoryId && !category) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Category not found" });
        }

        const newTransaction = await tx.transaction.create({
          data: {
            userId,
            categoryId,
            amount: await writeAmount(amount),
            currency,
            description: await writeDescription(description),
            isRecurring,
            createdAt: createdAt || new Date().toISOString(),
          },
        });

        if (isRecurring) {
          await tx.pendingTransaction.create({
            data: {
              userId,
              transactionId: newTransaction.id,
              scheduledAt: getNextRecurrenceDate(new Date(), 1),
            },
          });
        }

        const delta = category?.type === "INCOME" ? amount : -amount;
        const currentBalance = await tx.balance.findUnique({ where: { userId } });
        const currentAmount = currentBalance ? await readAmount(currentBalance.amount) : 0;
        const newBalanceAmount = currentAmount + delta;

        const newBalance = await tx.balance.upsert({
          where: { userId },
          update: { amount: await writeAmount(newBalanceAmount) },
          create: {
            userId,
            amount: await writeAmount(delta),
            currency: currency || "AUD",
          },
        });

        return {
          newTransaction: {
            ...newTransaction,
            description: await readDescription(newTransaction.description),
          },
          newBalance: await readAmount(newBalance.amount),
        };
      });
    }),
  getTotalIncomeByMonth: authenticatedProcedure
    .input(
      z.object({
        month: z
          .number()
          .min(1)
          .max(12)
          .default(new Date().getMonth() + 1),

        year: z.number().default(new Date().getFullYear()),
        timeZone: timeZoneInput,
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.userId;
      const { month, year, timeZone } = input;

      const { start: startOfMonth, end: startOfNextMonth } = getMonthRange(year, month, timeZone);

      const transactions = await prisma.transaction.findMany({
        where: {
          userId,
          categoryId: {
            lt: 8,
          },
          createdAt: {
            gte: startOfMonth,
            lt: startOfNextMonth,
          },
        },
        select: {
          amount: true,
        },
      });

      let totalIncome = 0;
      for (const tx of transactions) {
        totalIncome += await readAmount(tx.amount);
      }

      return {
        totalIncome,
      };
    }),
  getLatestIncomeAndExpenses: authenticatedProcedure.query(async ({ ctx }) => {
    const userId = ctx.userId;

    const latestIncome = await prisma.transaction.findMany({
      where: {
        userId,
        category: {
          type: "INCOME",
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 1,
    });

    const latestExpense = await prisma.transaction.findMany({
      where: {
        userId,
        category: {
          type: "EXPENSE",
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 1,
    });

    const latestIncomeTx = latestIncome[0];
    const latestExpenseTx = latestExpense[0];

    return {
      latestIncome: latestIncomeTx
        ? {
            ...latestIncomeTx,
            amount: await readAmount(latestIncomeTx.amount),
            description: await readDescription(latestIncomeTx.description),
          }
        : undefined,
      latestExpense: latestExpenseTx
        ? {
            ...latestExpenseTx,
            amount: await readAmount(latestExpenseTx.amount),
            description: await readDescription(latestExpenseTx.description),
          }
        : undefined,
    };
  }),
  updateTransaction: authenticatedProcedure
    .input(
      z.object({
        transactionId: z.string(),
        categoryId: z.number().optional(),
        amount: amountSchema,
        currency: z.enum(SupportedCurrency).optional(),
        description: z.string().max(100).optional(),
        createdAt: z.string().max(32).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.userId;
      const { transactionId, categoryId, amount, currency, description, createdAt } = input;

      return prisma.$transaction(async (tx) => {
        await lockUserBalanceUpdates(tx, userId);

        const original = await tx.transaction.findUnique({
          where: { id: transactionId, userId },
          include: { category: { select: { type: true } } },
        });
        if (!original) throw new TRPCError({ code: "NOT_FOUND" });

        if (original.type === "OPENING_BALANCE") {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Opening balance transactions cannot be edited",
          });
        }

        const oldType = original.category?.type;
        const oldAmount = await readAmount(original.amount);
        const oldDelta = oldType === "INCOME" ? oldAmount : -oldAmount;
        let newDelta = 0;
        if (categoryId) {
          const category = await tx.category.findFirst({
            where: {
              id: categoryId,
              OR: [{ userId }, { userId: null }],
            },
            select: { type: true },
          });
          if (!category) {
            throw new TRPCError({ code: "NOT_FOUND", message: "Category not found" });
          }
          newDelta = category.type === "INCOME" ? amount : -amount;
        } else if (original.categoryId) {
          newDelta = oldType === "INCOME" ? amount : -amount;
        }

        const updatedTransaction = await tx.transaction.update({
          where: { id: transactionId },
          data: {
            categoryId,
            amount: await writeAmount(amount),
            currency,
            description: await writeDescription(description),
            ...(createdAt ? { createdAt: new Date(createdAt) } : {}),
          },
        });

        const currentBalance = await tx.balance.findUnique({ where: { userId } });
        const currentAmount = currentBalance ? await readAmount(currentBalance.amount) : 0;
        const newBalanceAmount = currentAmount + (newDelta - oldDelta);

        await tx.balance.update({
          where: { userId },
          data: { amount: await writeAmount(newBalanceAmount) },
        });

        return {
          updatedTransaction: {
            ...updatedTransaction,
            description: await readDescription(updatedTransaction.description),
          },
        };
      });
    }),
});
