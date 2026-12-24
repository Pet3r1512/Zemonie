import prisma from "@/lib/prisma";
import { TRPCError } from "@trpc/server";
import z from "zod";
import { authenticatedProcedure, publicProcedure, router } from "./tRPC";

const feedbackConsent = {
  message: "Public feedback consent is required when feedback is provided",
  path: ["showFeedback"],
};

const reviewShape = {
  rating: z.number().int().min(1).max(5),
  feedback: z.string().trim().max(500).optional(),
  showFeedback: z.boolean().default(false),
  isAnonymous: z.boolean().default(false),
};

const reviewInput = z
  .object(reviewShape)
  .refine(({ feedback, showFeedback }) => !feedback || showFeedback, feedbackConsent);

const updateReviewInput = z
  .object({ reviewId: z.string().min(1), ...reviewShape })
  .refine(({ feedback, showFeedback }) => !feedback || showFeedback, feedbackConsent);

export const reviewsRouter = router({
  getSummary: publicProcedure.query(async () => {
    const summary = await prisma.appReview.aggregate({
      _avg: { rating: true },
      _count: { rating: true },
    });

    return {
      averageRating: summary["_avg"].rating ?? null,
      ratingCount: summary["_count"].rating,
    };
  }),

  listPublicFeedback: publicProcedure
    .input(z.array(z.string().trim().min(1)).max(6))
    .query(async ({ input }) => {
      if (input.length === 0) return [];

      const reviewIds = [...new Set(input)];
      const reviews = await prisma.appReview.findMany({
        where: {
          id: { in: reviewIds },
          showFeedback: true,
          feedback: { not: null, notIn: [""] },
        },
        select: {
          id: true,
          rating: true,
          feedback: true,
          isAnonymous: true,
          createdAt: true,
          user: { select: { name: true, image: true } },
        },
      });
      const reviewsById = new Map(reviews.map((review) => [review.id, review]));

      return reviewIds.flatMap((id) => {
        const review = reviewsById.get(id);
        if (!review) return [];

        return [
          {
            id: review.id,
            rating: review.rating,
            feedback: review.feedback ?? "",
            createdAt: review.createdAt.toISOString(),
            author: review.isAnonymous
              ? null
              : {
                  displayName: review.user.name.trim().split(/\s+/)[0] || "User",
                  avatar: review.user.image,
                },
          },
        ];
      });
    }),

  getMine: authenticatedProcedure.query(async ({ ctx }) => {
    const reviews = await prisma.appReview.findMany({
      where: { userId: ctx.userId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        rating: true,
        feedback: true,
        showFeedback: true,
        isAnonymous: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return {
      reviews: reviews.map((review) => ({
        ...review,
        createdAt: review.createdAt.toISOString(),
        updatedAt: review.updatedAt.toISOString(),
      })),
    };
  }),

  create: authenticatedProcedure.input(reviewInput).mutation(async ({ ctx, input }) => {
    await prisma.appReview.create({
      data: {
        userId: ctx.userId,
        rating: input.rating,
        feedback: input.feedback || null,
        showFeedback: input.showFeedback,
        isAnonymous: input.isAnonymous,
      },
    });

    return { success: true };
  }),

  updateMine: authenticatedProcedure.input(updateReviewInput).mutation(async ({ ctx, input }) => {
    const review = await prisma.appReview.findFirst({
      where: { id: input.reviewId, userId: ctx.userId },
      select: { id: true },
    });
    if (!review) {
      throw new TRPCError({ code: "NOT_FOUND", message: "Review not found" });
    }

    await prisma.appReview.update({
      where: { id: input.reviewId },
      data: {
        rating: input.rating,
        feedback: input.feedback || null,
        showFeedback: input.showFeedback,
        isAnonymous: input.isAnonymous,
      },
    });

    return { success: true };
  }),

  deleteMine: authenticatedProcedure
    .input(z.object({ reviewId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const { count } = await prisma.appReview.deleteMany({
        where: { id: input.reviewId, userId: ctx.userId },
      });
      if (count === 0) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Review not found" });
      }

      return { success: true };
    }),
});
