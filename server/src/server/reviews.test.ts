import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock, authMock } = vi.hoisted(() => ({
  prismaMock: {
    appReview: {
      aggregate: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
  authMock: { api: { getSession: vi.fn() } },
}));

vi.mock("@/lib/prisma", () => ({ default: prismaMock }));
vi.mock("@/lib/auth", () => ({ auth: authMock }));

import { reviewsRouter } from "./reviews";

const caller = () =>
  reviewsRouter.createCaller({
    req: new Request("http://localhost/api/trpc", { headers: { cookie: "session=test" } }),
    resHeaders: new Headers(),
    auth: authMock as never,
  } as never);

describe("reviewsRouter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.api.getSession.mockResolvedValue({ user: { id: "user-1" } });
    prismaMock.appReview.findFirst.mockResolvedValue(null);
    prismaMock.appReview.findMany.mockResolvedValue([]);
    prismaMock.appReview.create.mockResolvedValue({});
    prismaMock.appReview.update.mockResolvedValue({});
    prismaMock.appReview.deleteMany.mockResolvedValue({ count: 0 });
  });

  describe("getSummary", () => {
    it("aggregates every rating without visibility or anonymity filters", async () => {
      prismaMock.appReview.aggregate.mockResolvedValue({
        _avg: { rating: 4.25 },
        _count: { rating: 8 },
      });

      await expect(caller().getSummary()).resolves.toEqual({
        averageRating: 4.25,
        ratingCount: 8,
      });
      expect(prismaMock.appReview.aggregate).toHaveBeenCalledWith({
        _avg: { rating: true },
        _count: { rating: true },
      });
    });

    it("returns null and zero when there are no reviews", async () => {
      prismaMock.appReview.aggregate.mockResolvedValue({
        _avg: { rating: null },
        _count: { rating: 0 },
      });

      await expect(caller().getSummary()).resolves.toEqual({
        averageRating: null,
        ratingCount: 0,
      });
    });
  });

  describe("listPublicFeedback", () => {
    it("loads curated public reviews in input order without duplicates", async () => {
      const createdAt = new Date("2026-12-19T10:00:00.000Z");
      prismaMock.appReview.findMany.mockResolvedValue([
        {
          id: "review-1",
          rating: 5,
          feedback: "Useful and simple",
          isAnonymous: false,
          createdAt,
          user: {
            id: "private-user-id",
            name: "  Ada Lovelace  ",
            email: "ada@example.com",
            image: "https://example.com/ada.png",
          },
        },
        {
          id: "review-2",
          rating: 4,
          feedback: "Anonymous feedback",
          isAnonymous: true,
          createdAt: new Date("2026-12-18T10:00:00.000Z"),
          user: { name: "Should Not Leak", image: "private.png" },
        },
      ]);

      const result = await caller().listPublicFeedback(["review-2", "review-1", "review-2"]);

      expect(prismaMock.appReview.findMany).toHaveBeenCalledWith({
        where: {
          id: { in: ["review-2", "review-1"] },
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
      expect(result).toEqual([
        {
          id: "review-2",
          rating: 4,
          feedback: "Anonymous feedback",
          createdAt: "2026-12-18T10:00:00.000Z",
          author: null,
        },
        {
          id: "review-1",
          rating: 5,
          feedback: "Useful and simple",
          createdAt: createdAt.toISOString(),
          author: {
            displayName: "Ada",
            avatar: "https://example.com/ada.png",
          },
        },
      ]);
    });

    it("returns an empty list without querying the database for no IDs", async () => {
      await expect(caller().listPublicFeedback([])).resolves.toEqual([]);
      expect(prismaMock.appReview.findMany).not.toHaveBeenCalled();
    });

    it("accepts six IDs and omits unavailable reviews after normalizing IDs", async () => {
      const createdAt = new Date("2026-12-19T10:00:00.000Z");
      prismaMock.appReview.findMany.mockResolvedValue([
        {
          id: "review-2",
          rating: 3,
          feedback: "Easy to use",
          isAnonymous: false,
          createdAt,
          user: { name: "  ", image: null },
        },
      ]);

      await expect(
        caller().listPublicFeedback(["missing", " review-2 ", "review-2", "a", "b", "c"]),
      ).resolves.toEqual([
        {
          id: "review-2",
          rating: 3,
          feedback: "Easy to use",
          createdAt: createdAt.toISOString(),
          author: { displayName: "User", avatar: null },
        },
      ]);

      expect(prismaMock.appReview.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: { in: ["missing", "review-2", "a", "b", "c"] } }),
        }),
      );
    });

    it("rejects a whitespace-only curated ID before querying the database", async () => {
      await expect(caller().listPublicFeedback(["review-1", "   "])).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
      expect(prismaMock.appReview.findMany).not.toHaveBeenCalled();
    });

    it("rejects more than six curated review IDs", async () => {
      const reviewIds = Array.from({ length: 7 }, (_, index) => `review-${index}`);

      await expect(caller().listPublicFeedback(reviewIds)).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
      expect(prismaMock.appReview.findMany).not.toHaveBeenCalled();
    });
  });

  describe("getMine", () => {
    it("rejects unauthenticated requests before reading reviews", async () => {
      authMock.api.getSession.mockResolvedValue(null);

      await expect(caller().getMine()).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      expect(prismaMock.appReview.findMany).not.toHaveBeenCalled();
    });

    it("allows a first review and returns an empty history", async () => {
      await expect(caller().getMine()).resolves.toEqual({ reviews: [] });
      expect(prismaMock.appReview.findMany).toHaveBeenCalledWith({
        where: { userId: "user-1" },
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
    });

    it("returns own reviews with their creation and edit timestamps as ISO dates", async () => {
      const createdAt = new Date("2026-12-10T10:00:00.000Z");
      const updatedAt = new Date("2026-12-19T11:00:00.000Z");
      prismaMock.appReview.findMany.mockResolvedValue([
        {
          id: "review-1",
          rating: 3,
          feedback: null,
          showFeedback: false,
          isAnonymous: true,
          createdAt,
          updatedAt,
        },
      ]);

      await expect(caller().getMine()).resolves.toEqual({
        reviews: [
          {
            id: "review-1",
            rating: 3,
            feedback: null,
            showFeedback: false,
            isAnonymous: true,
            createdAt: createdAt.toISOString(),
            updatedAt: updatedAt.toISOString(),
          },
        ],
      });
    });
  });

  describe("create", () => {
    it("rejects unauthenticated requests before creating reviews", async () => {
      authMock.api.getSession.mockResolvedValue(null);

      await expect(caller().create({ rating: 5 })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      expect(prismaMock.appReview.create).not.toHaveBeenCalled();
    });

    it("trims feedback, applies defaults, and returns success", async () => {
      await expect(
        caller().create({ rating: 5, feedback: "  Great app  ", showFeedback: true }),
      ).resolves.toEqual({ success: true });

      expect(prismaMock.appReview.create).toHaveBeenCalledWith({
        data: {
          userId: "user-1",
          rating: 5,
          feedback: "Great app",
          showFeedback: true,
          isAnonymous: false,
        },
      });
    });

    it("stores whitespace-only feedback as null", async () => {
      await caller().create({ rating: 4, feedback: "  \n  " });

      expect(prismaMock.appReview.create).toHaveBeenCalledWith({
        data: {
          userId: "user-1",
          rating: 4,
          feedback: null,
          showFeedback: false,
          isAnonymous: false,
        },
      });
    });

    it("accepts 500 trimmed characters and rejects longer feedback", async () => {
      const feedback = "a".repeat(500);
      await caller().create({ rating: 5, feedback: ` ${feedback} `, showFeedback: true });
      expect(prismaMock.appReview.create.mock.calls[0][0].data.feedback).toBe(feedback);

      await expect(
        caller().create({ rating: 5, feedback: "a".repeat(501), showFeedback: true }),
      ).rejects.toThrow();
      expect(prismaMock.appReview.create).toHaveBeenCalledTimes(1);
    });

    it("requires public feedback consent for non-empty feedback", async () => {
      await expect(caller().create({ rating: 5, feedback: "Private text" })).rejects.toThrow(
        "Public feedback consent",
      );
      expect(prismaMock.appReview.create).not.toHaveBeenCalled();
    });

    it.each([0, 6, 1.5])("rejects invalid rating %s", async (rating) => {
      await expect(caller().create({ rating })).rejects.toThrow();
      expect(prismaMock.appReview.create).not.toHaveBeenCalled();
    });

    it("allows creating multiple reviews without a cooldown", async () => {
      prismaMock.appReview.findFirst.mockResolvedValue({
        createdAt: new Date("2026-12-19T12:00:00.000Z"),
      });

      await expect(caller().create({ rating: 5 })).resolves.toEqual({ success: true });
      await expect(caller().create({ rating: 4 })).resolves.toEqual({ success: true });

      expect(prismaMock.appReview.create).toHaveBeenCalledTimes(2);
      expect(prismaMock.appReview.findFirst).not.toHaveBeenCalled();
    });
  });

  describe("updateMine", () => {
    it("updates only owned fields without resetting creation time", async () => {
      prismaMock.appReview.findFirst.mockResolvedValue({ id: "review-1" });

      await expect(
        caller().updateMine({
          reviewId: "review-1",
          rating: 1,
          feedback: "  Updated feedback  ",
          showFeedback: true,
          isAnonymous: true,
        }),
      ).resolves.toEqual({ success: true });

      expect(prismaMock.appReview.findFirst).toHaveBeenCalledWith({
        where: { id: "review-1", userId: "user-1" },
        select: { id: true },
      });
      expect(prismaMock.appReview.update).toHaveBeenCalledWith({
        where: { id: "review-1" },
        data: {
          rating: 1,
          feedback: "Updated feedback",
          showFeedback: true,
          isAnonymous: true,
        },
      });
      expect(prismaMock.appReview.update.mock.calls[0][0].data).not.toHaveProperty("createdAt");
      expect(prismaMock.appReview.update.mock.calls[0][0].data).not.toHaveProperty("updatedAt");
      expect(prismaMock.appReview.create).not.toHaveBeenCalled();
      expect(prismaMock.appReview.deleteMany).not.toHaveBeenCalled();
    });

    it("clears written feedback and public display when saving a rating-only edit", async () => {
      prismaMock.appReview.findFirst.mockResolvedValue({ id: "review-1" });

      await expect(
        caller().updateMine({ reviewId: "review-1", rating: 5, feedback: "  " }),
      ).resolves.toEqual({ success: true });
      expect(prismaMock.appReview.update).toHaveBeenCalledWith({
        where: { id: "review-1" },
        data: { rating: 5, feedback: null, showFeedback: false, isAnonymous: false },
      });
    });

    it.each([
      ["an empty review ID", { reviewId: "", rating: 5 }],
      ["a fractional rating", { reviewId: "review-1", rating: 4.5 }],
      [
        "written feedback without consent",
        { reviewId: "review-1", rating: 5, feedback: "Written feedback", showFeedback: false },
      ],
      [
        "feedback longer than 500 characters",
        { reviewId: "review-1", rating: 5, feedback: "a".repeat(501), showFeedback: true },
      ],
    ])("rejects %s before accessing the database", async (_case, input) => {
      await expect(caller().updateMine(input)).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(prismaMock.appReview.findFirst).not.toHaveBeenCalled();
      expect(prismaMock.appReview.update).not.toHaveBeenCalled();
    });

    it("rejects unauthenticated requests before looking up a review to edit", async () => {
      authMock.api.getSession.mockResolvedValue(null);

      await expect(caller().updateMine({ reviewId: "review-1", rating: 5 })).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
      expect(prismaMock.appReview.findFirst).not.toHaveBeenCalled();
      expect(prismaMock.appReview.update).not.toHaveBeenCalled();
    });

    it("rejects a review owned by another user", async () => {
      await expect(caller().updateMine({ reviewId: "review-2", rating: 4 })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      expect(prismaMock.appReview.update).not.toHaveBeenCalled();
    });
  });

  describe("deleteMine", () => {
    it("rejects unauthenticated requests before deleting", async () => {
      authMock.api.getSession.mockResolvedValue(null);

      await expect(caller().deleteMine({ reviewId: "review-1" })).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
      expect(prismaMock.appReview.deleteMany).not.toHaveBeenCalled();
    });

    it("deletes only a review owned by the current user", async () => {
      prismaMock.appReview.deleteMany.mockResolvedValue({ count: 1 });

      await expect(caller().deleteMine({ reviewId: "review-1" })).resolves.toEqual({
        success: true,
      });
      expect(prismaMock.appReview.deleteMany).toHaveBeenCalledWith({
        where: { id: "review-1", userId: "user-1" },
      });
    });

    it("rejects missing or unowned reviews", async () => {
      prismaMock.appReview.deleteMany.mockResolvedValue({ count: 0 });

      await expect(caller().deleteMine({ reviewId: "review-2" })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });
});
