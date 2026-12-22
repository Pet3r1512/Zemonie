import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import { trpc } from "@/lib/trpc";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type RefObject } from "react";
import formatReviewDate from "./formatReviewDate";
import ReviewForm from "./ReviewForm";
import StarRating from "./StarRating";
import type { OwnReview } from "./types";

export default function ReviewDialog({
  open,
  onOpenChange,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
}) {
  const [editingReview, setEditingReview] = useState<OwnReview | null>(null);
  const session = authClient.useSession();
  const userId = session.data?.user.id;
  const userKey = userId ?? "anonymous";
  const queryKey = trpc.reviews.getMine.queryKey();
  const query = useQuery({
    ...trpc.reviews.getMine.queryOptions(),
    // Keep tRPC's two-element key shape while scoping cached review history by session user.
    queryKey: [queryKey[0], { ...queryKey[1], userId }] as unknown as typeof queryKey,
    enabled: open,
  });

  useEffect(() => {
    setEditingReview(null);
  }, [userId]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setEditingReview(null);
    onOpenChange(nextOpen);
  };

  const reviews = query.data?.reviews ?? [];
  const activeEditingReview =
    editingReview && reviews.some((review) => review.id === editingReview.id)
      ? editingReview
      : null;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-lg"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          returnFocusRef?.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>{activeEditingReview ? "Edit your review" : "Review Zemonie"}</DialogTitle>
          <DialogDescription>
            {activeEditingReview
              ? "Update your rating, feedback, or public attribution."
              : "Share your experience with Zemonie."}
          </DialogDescription>
        </DialogHeader>

        {(query.isLoading || query.isFetching) && !query.data && (
          <p role="status">Loading your reviews…</p>
        )}
        {query.isError && !query.isFetching && (
          <div role="alert" className="space-y-3 text-sm">
            <p>Could not load your reviews. Please try again.</p>
            <Button type="button" variant="outline" onClick={() => query.refetch()}>
              Retry
            </Button>
          </div>
        )}

        {query.data && activeEditingReview && (
          <ReviewForm
            key={`${userKey}-${activeEditingReview.id}`}
            review={activeEditingReview}
            onSaved={() => handleOpenChange(false)}
          />
        )}

        {query.data && !activeEditingReview && (
          <>
            <ReviewForm key={`create-review-${userKey}`} onSaved={() => handleOpenChange(false)} />

            {reviews.length > 0 && (
              <section aria-labelledby="previous-reviews-heading" className="space-y-3">
                <h3 id="previous-reviews-heading" className="text-sm font-semibold">
                  Your previous reviews
                </h3>
                <div className="space-y-3">
                  {reviews.map((review) => (
                    <article
                      key={review.id}
                      className="rounded-lg border border-gray-200 p-3 dark:border-white/12"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <StarRating value={review.rating} readOnly />
                          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            <time dateTime={review.createdAt}>
                              {formatReviewDate(review.createdAt)}
                            </time>
                            {review.updatedAt !== review.createdAt && (
                              <span>
                                {" · "}Edited{" "}
                                <time dateTime={review.updatedAt}>
                                  {formatReviewDate(review.updatedAt)}
                                </time>
                              </span>
                            )}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Edit review ${review.id}`}
                          onClick={() => setEditingReview(review)}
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
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
