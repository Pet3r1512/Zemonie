import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import formatReviewDate from "./formatReviewDate";
import ReviewForm from "./ReviewForm";
import StarRating from "./StarRating";
import type { OwnReview } from "./types";

export function ReviewDialogHeader({ isEditing }: { isEditing: boolean }) {
  return (
    <DialogHeader>
      <DialogTitle>{isEditing ? "Edit your review" : "Review Zemonie"}</DialogTitle>
      <DialogDescription>
        {isEditing
          ? "Update your rating, feedback, or public attribution."
          : "Share your experience with Zemonie."}
      </DialogDescription>
    </DialogHeader>
  );
}

export function ReviewDialogBody({
  hasData,
  isLoading,
  isFetching,
  isError,
  onRetry,
  activeEditingReview,
  userKey,
  interactionKey,
  onSaved,
  reviews,
  onEdit,
}: {
  hasData: boolean;
  isLoading: boolean;
  isFetching: boolean;
  isError: boolean;
  onRetry: () => void;
  activeEditingReview: OwnReview | null;
  userKey: string;
  interactionKey: number;
  onSaved: () => void;
  reviews: OwnReview[];
  onEdit: (review: OwnReview) => void;
}) {
  if (!hasData) {
    if (isLoading || isFetching) {
      return <p role="status">Loading your reviews…</p>;
    }
    if (isError && !isFetching) {
      return (
        <div role="alert" className="space-y-3 text-sm">
          <p>Could not load your reviews. Please try again.</p>
          <Button type="button" variant="outline" onClick={onRetry}>
            Retry
          </Button>
        </div>
      );
    }
    return null;
  }

  if (activeEditingReview) {
    return (
      <ReviewForm
        key={`${userKey}-${interactionKey}-${activeEditingReview.id}`}
        review={activeEditingReview}
        onSaved={onSaved}
      />
    );
  }

  return (
    <>
      <ReviewForm key={`create-review-${userKey}-${interactionKey}`} onSaved={onSaved} />
      <ReviewHistoryList reviews={reviews} onEdit={onEdit} />
    </>
  );
}

function ReviewHistoryList({
  reviews,
  onEdit,
}: {
  reviews: OwnReview[];
  onEdit: (review: OwnReview) => void;
}) {
  if (reviews.length === 0) return null;

  return (
    <section aria-labelledby="previous-reviews-heading" className="space-y-3">
      <h3 id="previous-reviews-heading" className="text-sm font-semibold">
        Your previous reviews
      </h3>
      <div className="space-y-3">
        {reviews.map((review) => (
          <ReviewHistoryItem key={review.id} review={review} onEdit={onEdit} />
        ))}
      </div>
    </section>
  );
}

function ReviewHistoryItem({
  review,
  onEdit,
}: {
  review: OwnReview;
  onEdit: (review: OwnReview) => void;
}) {
  return (
    <article className="rounded-lg border border-gray-200 p-3 dark:border-white/12">
      <div className="flex items-start justify-between gap-3">
        <div>
          <StarRating value={review.rating} readOnly />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            <time dateTime={review.createdAt}>{formatReviewDate(review.createdAt)}</time>
            {review.updatedAt !== review.createdAt && (
              <span>
                {" · "}Edited{" "}
                <time dateTime={review.updatedAt}>{formatReviewDate(review.updatedAt)}</time>
              </span>
            )}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Edit review ${review.id}`}
          onClick={() => onEdit(review)}
        >
          Edit
        </Button>
      </div>
      {review.feedback && (
        <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700 dark:text-gray-300">
          {review.feedback}
        </p>
      )}
    </article>
  );
}
