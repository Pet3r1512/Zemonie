import AvatarSprites from "@/components/Dashboard/Setup/AvatarSprites";
import { trpc } from "@/lib/trpc";
import { useQuery } from "@tanstack/react-query";
import ReviewCard from "./ReviewCard";

// Paste curated AppReview IDs here; an empty list hides the section.
export const FEATURED_REVIEW_IDS: string[] = [];

export default function ReviewList({
  reviewIds = FEATURED_REVIEW_IDS,
}: {
  reviewIds?: string[];
} = {}) {
  const hasReviews = reviewIds.length > 0;
  const { data, isLoading, isError } = useQuery({
    ...trpc.reviews.listPublicFeedback.queryOptions(reviewIds),
    enabled: hasReviews,
  });

  if (!hasReviews || isLoading || isError) return null;

  const reviews = (data ?? []).filter((review) => review.feedback.trim()).slice(0, 6);
  if (reviews.length === 0) return null;

  return (
    <section aria-labelledby="user-reviews-heading" className="px-4 py-16 md:py-24 dark:bg-dark-bg">
      <AvatarSprites />
      <div className="mx-auto max-w-6xl">
        <h2
          id="user-reviews-heading"
          className="text-center font-display text-3xl font-bold tracking-[-0.03em] text-gray-900 md:text-4xl dark:text-white"
        >
          What users say
        </h2>
        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {reviews.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      </div>
    </section>
  );
}
