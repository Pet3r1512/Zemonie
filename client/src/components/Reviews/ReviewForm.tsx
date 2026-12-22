import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { ReviewFields, ReviewFormActions } from "./ReviewFormFields";
import type { OwnReview, ReviewFormValues } from "./types";
import useReviewMutations from "./useReviewMutations";

function getDefaultValues(review?: OwnReview): ReviewFormValues {
  return {
    rating: review?.rating ?? 0,
    feedback: review?.feedback ?? "",
    showFeedback: review?.showFeedback ?? false,
    isAnonymous: review?.isAnonymous ?? false,
  };
}

export default function ReviewForm({
  review,
  onSaved,
}: {
  review?: OwnReview;
  onSaved: () => void;
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const methods = useForm<ReviewFormValues>({ defaultValues: getDefaultValues(review) });
  const { createMutation, updateMutation, deleteMutation, isSaving, isDeleting, isPending } =
    useReviewMutations(onSaved);

  const onSubmit = (values: ReviewFormValues) => {
    const feedback = values.feedback.trim();
    const input = {
      rating: values.rating,
      feedback: feedback || undefined,
      showFeedback: Boolean(feedback) && values.showFeedback,
      isAnonymous: values.isAnonymous,
    };

    if (review) updateMutation.mutate({ ...input, reviewId: review.id });
    else createMutation.mutate(input);
  };

  const handleDelete = () => {
    if (review) deleteMutation.mutate({ reviewId: review.id });
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(onSubmit)} className="space-y-5">
        <ReviewFields />
        <ReviewFormActions
          review={review}
          confirmingDelete={confirmingDelete}
          isPending={isPending}
          isSaving={isSaving}
          isDeleting={isDeleting}
          onCancelDelete={() => setConfirmingDelete(false)}
          onDelete={handleDelete}
          onShowDelete={() => setConfirmingDelete(true)}
        />
      </form>
    </FormProvider>
  );
}
