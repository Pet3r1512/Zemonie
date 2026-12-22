import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import ShortenUserName from "@/helpers/shortenUserName";
import { UserRound } from "lucide-react";
import StarRating from "./StarRating";
import type { PublicReview } from "./types";

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatReviewDate(date: string) {
  return dateFormatter.format(new Date(date));
}

export default function ReviewCard({ review }: { review: PublicReview }) {
  const displayName = review.author
    ? review.author.displayName.trim().split(/\s+/)[0] || "User"
    : "Anonymous";
  const avatar = review.author?.avatar;
  const avatarId = avatar?.replace(/^avatar-/, "");
  const isRemoteAvatar = avatar?.startsWith("http://") || avatar?.startsWith("https://");
  const avatarFallback = review.author ? (
    <span className="text-xs font-semibold">{ShortenUserName(displayName)}</span>
  ) : (
    <UserRound className="size-4" aria-hidden="true" />
  );

  return (
    <article
      aria-label={`Review by ${displayName}`}
      className="flex h-full flex-col rounded-[14px] border border-gray-200 bg-white p-5 shadow-sm dark:border-white/12 dark:bg-dark-card"
    >
      <StarRating value={review.rating} readOnly />
      <p className="mt-4 flex-1 whitespace-pre-wrap text-sm leading-relaxed text-gray-700 dark:text-gray-300">
        {review.feedback}
      </p>
      <div className="mt-5 flex items-center gap-3 border-t border-gray-100 pt-4 dark:border-white/8">
        <Avatar className="size-9 bg-gray-100 dark:bg-white/8">
          {isRemoteAvatar ? (
            <>
              <AvatarImage src={avatar ?? undefined} alt="" />
              <AvatarFallback>{avatarFallback}</AvatarFallback>
            </>
          ) : avatarId ? (
            <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
              <use href={`#avatar-${avatarId}`} />
            </svg>
          ) : (
            <AvatarFallback>{avatarFallback}</AvatarFallback>
          )}
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">
            {displayName}
          </p>
          <time dateTime={review.createdAt} className="text-xs text-gray-500 dark:text-gray-400">
            {formatReviewDate(review.createdAt)}
          </time>
        </div>
      </div>
    </article>
  );
}
