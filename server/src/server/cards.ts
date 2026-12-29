import z from "zod";
import { authenticatedProcedure, router } from "./tRPC";
import prisma from "@/lib/prisma";
import { calculateCardBalance } from "@/lib/cardBalance";

export const cardsRouter = router({
  getBalance: authenticatedProcedure
    .input(
      z.object({
        cardId: z.string(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.userId;
      const { cardId } = input;

      const { balance: amount, currency } = await prisma.$transaction(async (tx) => {
        return calculateCardBalance(tx, cardId, userId);
      });

      return { status: "success", cardId, balance: amount, currency };
    }),
});
