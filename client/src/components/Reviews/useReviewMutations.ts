import { trpc } from "@/lib/trpc";
import { usePostHog } from "@posthog/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

export default function useReviewMutations(onSaved: () => void) {
  const queryClient = useQueryClient();
  const posthog = usePostHog();
  const { t } = useTranslation();
  const isActiveRef = useRef(true);

  useEffect(() => {
    isActiveRef.current = true;
    return () => {
      isActiveRef.current = false;
    };
  }, []);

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
    onSuccess: (_data, variables) => {
      posthog?.capture("review_submitted", {
        action: "created",
        rating: variables.rating,
        has_feedback: Boolean(variables.feedback),
        is_anonymous: variables.isAnonymous,
      });
      return onSuccess(t("reviews.thanksForReview"));
    },
    onError: (error) => {
      toast.error(error.message || t("reviews.couldNotSave"));
    },
  });

  const updateMutation = useMutation({
    ...trpc.reviews.updateMine.mutationOptions(),
    onSuccess: (_data, variables) => {
      posthog?.capture("review_submitted", {
        action: "updated",
        rating: variables.rating,
        has_feedback: Boolean(variables.feedback),
        is_anonymous: variables.isAnonymous,
      });
      return onSuccess(t("reviews.reviewUpdated"));
    },
    onError: (error) => {
      toast.error(error.message || t("reviews.couldNotSave"));
    },
  });

  const deleteMutation = useMutation({
    ...trpc.reviews.deleteMine.mutationOptions(),
    onSuccess: () => {
      posthog?.capture("review_deleted");
      return onSuccess(t("reviews.reviewDeleted"));
    },
    onError: (error) => {
      toast.error(error.message || t("reviews.couldNotDelete"));
    },
  });

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const isDeleting = deleteMutation.isPending;

  return {
    createMutation,
    updateMutation,
    deleteMutation,
    isSaving,
    isDeleting,
    isPending: isSaving || isDeleting,
  };
}
