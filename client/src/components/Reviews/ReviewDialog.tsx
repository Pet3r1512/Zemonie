import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { RefObject } from "react";
import { ReviewDialogBody, ReviewDialogHeader } from "./ReviewDialogParts";
import useReviewDialog from "./useReviewDialog";

export default function ReviewDialog({
  open,
  onOpenChange,
  returnFocusRef,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocusRef?: RefObject<HTMLButtonElement | null>;
}) {
  const { query, userKey, reviews, activeEditingReview, setEditingReview, interactionKey } =
    useReviewDialog(open);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) setEditingReview(null);
    onOpenChange(nextOpen);
  };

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
          interactionKey={interactionKey}
          onSaved={() => handleOpenChange(false)}
          reviews={reviews}
          onEdit={setEditingReview}
        />
      </DialogContent>
    </Dialog>
  );
}
