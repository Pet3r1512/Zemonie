import { useQuery } from "@tanstack/react-query";
import { trpc } from "@/lib/trpc";
import RatingBadge from "./RatingBadge";

const highlight = "text-yellow-500 dark:text-yellow-400";

export default function ReviewSummaryBadge() {
  const { data, isLoading, isError } = useQuery(trpc.reviews.getSummary.queryOptions());
  const summary =
    !isLoading && !isError && data && data.averageRating !== null && data.ratingCount > 0
      ? { averageRating: data.averageRating, ratingCount: data.ratingCount }
      : null;

  const title = isLoading ? (
    "Loading reviews…"
  ) : isError ? (
    "Reviews unavailable"
  ) : summary ? (
    <>
      <span className={`font-semibold ${highlight}`}>{summary.averageRating.toFixed(1)}</span>
      <span className="text-gray-500 dark:text-gray-400"> / 5</span>
    </>
  ) : (
    "No reviews yet"
  );

  return (
    <div role="status" aria-live="polite" className="inline-flex items-center justify-center">
      <RatingBadge
        rating={summary?.averageRating}
        title={title}
        subtitle={
          summary && (
            <>
              <span className={`font-semibold ${highlight}`}>{summary.ratingCount}</span>{" "}
              <span className="ml-1.5">{summary.ratingCount === 1 ? "review" : "reviews"}</span>
            </>
          )
        }
      />
    </div>
  );
}
