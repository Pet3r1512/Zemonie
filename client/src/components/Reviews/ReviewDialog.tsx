import { Dialog, DialogContent } from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import { trpc } from "@/lib/trpc";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type RefObject } from "react";
import { ReviewDialogBody, ReviewDialogHeader } from "./ReviewDialogParts";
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
        <ReviewDialogHeader isEditing={Boolean(activeEditingReview)} />
        <ReviewDialogBody
          hasData={Boolean(query.data)}
          isLoading={query.isLoading}
          isFetching={query.isFetching}
          isError={query.isError}
          onRetry={() => query.refetch()}
          activeEditingReview={activeEditingReview}
          userKey={userKey}
          onSaved={() => handleOpenChange(false)}
          reviews={reviews}
          onEdit={setEditingReview}
        />
      </DialogContent>
    </Dialog>
  );
}
