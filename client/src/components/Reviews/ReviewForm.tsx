import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/lib/trpc";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import StarRating from "./StarRating";
import type { OwnReview } from "./types";

type ReviewFormValues = {
  rating: number;
  feedback: string;
  showFeedback: boolean;
  isAnonymous: boolean;
};

export default function ReviewForm({
  review,
  onSaved,
}: {
  review?: OwnReview;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const isActiveRef = useRef(true);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  useEffect(() => {
    isActiveRef.current = true;
    return () => {
      isActiveRef.current = false;
    };
  }, []);
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<ReviewFormValues>({
    defaultValues: {
      rating: review?.rating ?? 0,
      feedback: review?.feedback ?? "",
      showFeedback: review?.showFeedback ?? false,
      isAnonymous: review?.isAnonymous ?? false,
    },
  });

  const onSuccess = async (message: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: trpc.reviews.getSummary.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.reviews.listPublicFeedback.queryKey() }),
      queryClient.invalidateQueries({ queryKey: trpc.reviews.getMine.queryKey() }),
    ]);
    toast.success(message);
    if (isActiveRef.current) onSaved();
  };
  const createMutation = useMutation({
    ...trpc.reviews.create.mutationOptions(),
    onSuccess: () => onSuccess("Thanks for your review!"),
    onError: (error) => {
      toast.error(error.message || "Could not save your review. Please try again.");
    },
  });
  const updateMutation = useMutation({
    ...trpc.reviews.updateMine.mutationOptions(),
    onSuccess: () => onSuccess("Review updated"),
    onError: (error) => {
      toast.error(error.message || "Could not save your review. Please try again.");
    },
  });
  const deleteMutation = useMutation({
    ...trpc.reviews.deleteMine.mutationOptions(),
    onSuccess: () => onSuccess("Review deleted"),
    onError: (error) => {
      toast.error(error.message || "Could not delete your review. Please try again.");
    },
  });

  const feedback = watch("feedback");
  const hasFeedback = feedback.trim().length > 0;
  const isSaving = createMutation.isPending || updateMutation.isPending;
  const isDeleting = deleteMutation.isPending;
  const isPending = isSaving || isDeleting;

  const onSubmit = (values: ReviewFormValues) => {
    const input = {
      rating: values.rating,
      feedback: values.feedback.trim() || undefined,
      showFeedback: hasFeedback && values.showFeedback,
      isAnonymous: values.isAnonymous,
    };

    if (review) updateMutation.mutate({ ...input, reviewId: review.id });
    else createMutation.mutate(input);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
      <FieldGroup>
        <Field>
          <Label>Your rating</Label>
          <Controller
            name="rating"
            control={control}
            rules={{
              required: "Please select a rating",
              min: { value: 1, message: "Please select a rating" },
            }}
            render={({ field }) => (
              <StarRating
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                label="Your rating"
              />
            )}
          />
          <FieldError errors={[errors.rating]} />
        </Field>

        <Field>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="review-feedback">Feedback (optional)</Label>
            <span className="text-xs text-gray-500 dark:text-gray-400">{feedback.length}/500</span>
          </div>
          <textarea
            id="review-feedback"
            rows={4}
            maxLength={500}
            aria-invalid={!!errors.feedback}
            aria-describedby="review-feedback-disclosure"
            className="w-full resize-none rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/12"
            {...register("feedback", {
              maxLength: { value: 500, message: "Feedback must be 500 characters or fewer" },
            })}
          />
          <p id="review-feedback-disclosure" className="text-xs text-gray-500 dark:text-gray-400">
            Written feedback may be displayed publicly. Do not include sensitive personal or
            financial information.
          </p>
          <FieldError errors={[errors.feedback]} />
        </Field>

        {hasFeedback && (
          <Field>
            <div className="flex items-start gap-2.5">
              <Controller
                name="showFeedback"
                control={control}
                rules={{
                  validate: (value) => value || "Consent is required to submit written feedback",
                }}
                render={({ field }) => (
                  <Checkbox
                    id="review-show-feedback"
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    onBlur={field.onBlur}
                  />
                )}
              />
              <Label htmlFor="review-show-feedback" className="text-sm font-normal leading-snug">
                I consent to this feedback being shown publicly
              </Label>
            </div>
            <FieldError errors={[errors.showFeedback]} />
          </Field>
        )}

        <Field orientation="horizontal">
          <div className="flex-1 space-y-1">
            <Label htmlFor="review-anonymous">Post anonymously</Label>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Your name and avatar will not appear with public feedback.
            </p>
          </div>
          <Controller
            name="isAnonymous"
            control={control}
            render={({ field }) => (
              <Switch
                id="review-anonymous"
                aria-label="Post anonymously"
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        </Field>
      </FieldGroup>

      {review && confirmingDelete && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-3 text-sm dark:border-red-900/50 dark:bg-red-950/30"
        >
          <p className="font-medium text-red-800 dark:text-red-200">
            Delete this review permanently?
          </p>
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => setConfirmingDelete(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isPending}
              onClick={() => deleteMutation.mutate({ reviewId: review.id })}
            >
              {isDeleting ? "Deleting…" : "Delete permanently"}
            </Button>
          </div>
        </div>
      )}

      <DialogFooter>
        {review && !confirmingDelete && (
          <Button
            type="button"
            variant="ghost"
            disabled={isPending}
            className="text-red-600 hover:bg-red-50 hover:text-red-700 sm:mr-auto dark:text-red-400 dark:hover:bg-red-950/30"
            onClick={() => setConfirmingDelete(true)}
          >
            Delete review
          </Button>
        )}
        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
          {isSaving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
          {isSaving ? "Saving…" : review ? "Save review" : "Submit review"}
        </Button>
      </DialogFooter>
    </form>
  );
}
