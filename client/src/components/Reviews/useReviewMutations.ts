import { trpc } from "@/lib/trpc";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

export default function useReviewMutations(onSaved: () => void) {
  const queryClient = useQueryClient();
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
