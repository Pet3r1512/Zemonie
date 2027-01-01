import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { LoaderCircle } from "lucide-react";
import { Controller, useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import StarRating from "./StarRating";
import type { OwnReview, ReviewFormValues } from "./types";

export function ReviewFields() {
  const { t } = useTranslation();
  const {
    control,
    register,
    watch,
    formState: { errors },
  } = useFormContext<ReviewFormValues>();
  const feedback = watch("feedback");
  const hasFeedback = feedback.trim().length > 0;

  return (
    <FieldGroup>
      <Field>
        <Label>{t("reviews.rating")}</Label>
        <Controller
          name="rating"
          control={control}
          rules={{
            required: t("reviews.couldNotSave"),
            min: { value: 1, message: t("reviews.couldNotSave") },
          }}
          render={({ field }) => (
            <StarRating
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              label={t("reviews.rating")}
            />
          )}
        />
        <FieldError errors={[errors.rating]} />
      </Field>

      <Field>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="review-feedback">{t("reviews.feedback")}</Label>
          <span className="text-xs text-gray-500 dark:text-gray-400">{feedback.length}/500</span>
        </div>
        <textarea
          id="review-feedback"
          rows={4}
          maxLength={500}
          aria-invalid={!!errors.feedback}
          aria-describedby="review-feedback-disclosure"
          className="w-full resize-none rounded-md border border-input bg-transparent px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:pointer-fine:text-sm dark:border-white/12"
          {...register("feedback", {
            maxLength: { value: 500, message: "Feedback must be 500 characters or fewer" },
          })}
        />
        <p id="review-feedback-disclosure" className="text-xs text-gray-500 dark:text-gray-400">
          Written feedback may be displayed publicly. Do not include sensitive personal or financial
          information.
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
                validate: (value) => value || t("reviews.showFeedbackRequired"),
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
              {t("reviews.showFeedback")}
            </Label>
          </div>
          <FieldError errors={[errors.showFeedback]} />
        </Field>
      )}

      <Field orientation="horizontal">
        <div className="flex-1 space-y-1">
          <Label htmlFor="review-anonymous">{t("reviews.isAnonymous")}</Label>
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
              aria-label={t("reviews.isAnonymous")}
              checked={field.value}
              onCheckedChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
      </Field>
    </FieldGroup>
  );
}

export function ReviewFormActions({
  review,
  confirmingDelete,
  isPending,
  isSaving,
  isDeleting,
  onCancelDelete,
  onDelete,
  onShowDelete,
}: {
  review?: OwnReview;
  confirmingDelete: boolean;
  isPending: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  onCancelDelete: () => void;
  onDelete: () => void;
  onShowDelete: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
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
              onClick={onCancelDelete}
            >
              {t("reviews.cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isPending}
              onClick={onDelete}
            >
              {isDeleting ? t("reviews.deleting") : t("reviews.deletePermanently")}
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
            onClick={onShowDelete}
          >
            {t("reviews.deleteReview")}
          </Button>
        )}
        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
          {isSaving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
          {isSaving
            ? t("reviews.saving")
            : review
              ? t("reviews.saveReview")
              : t("reviews.submitReview")}
        </Button>
      </DialogFooter>
    </>
  );
}
