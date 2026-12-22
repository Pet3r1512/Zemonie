import { authClient } from "@/lib/auth-client";
import { trpc } from "@/lib/trpc";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { OwnReview } from "./types";

function getActiveEditingReview(editingReview: OwnReview | null, reviews: OwnReview[]) {
  if (!editingReview) return null;
  return reviews.some((review) => review.id === editingReview.id) ? editingReview : null;
}

export default function useReviewDialog(open: boolean) {
  const [editingReview, setEditingReview] = useState<OwnReview | null>(null);
  const [interactionKey, setInteractionKey] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setInteractionKey((key) => key + 1);
  }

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

  const reviews = query.data?.reviews ?? [];

  return {
    query,
    userKey,
    reviews,
    activeEditingReview: getActiveEditingReview(editingReview, reviews),
    setEditingReview,
    interactionKey,
  };
}
