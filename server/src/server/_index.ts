import { analyticsRouter } from "./analytics";
import { balancesRouter } from "./balance";
import { budgetRouter } from "./budget";
import { cardsRouter } from "./cards";
import { categoriesRouter } from "./categories";
import { reviewsRouter } from "./reviews";
import { transactionsRouter } from "./transactions";
import { router } from "./tRPC";
import { userRouter } from "./user";

export const appRouter = router({
  transactions: transactionsRouter,
  balances: balancesRouter,
  categories: categoriesRouter,
  analytics: analyticsRouter,
  user: userRouter,
  budget: budgetRouter,
  reviews: reviewsRouter,
  cards: cardsRouter,
});

export type AppRouter = typeof appRouter;
