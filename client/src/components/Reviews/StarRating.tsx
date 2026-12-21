import { cn } from "@/lib/utils";
import { Star } from "lucide-react";
import { useId } from "react";

const ratings = [1, 2, 3, 4, 5];

type StarRatingProps = {
  value: number;
  onChange?: (value: number) => void;
  onBlur?: () => void;
  readOnly?: boolean;
  disabled?: boolean;
  label?: string;
  name?: string;
};

export default function StarRating({
  value,
  onChange,
  onBlur,
  readOnly = false,
  disabled = false,
  label = "Rating",
  name,
}: StarRatingProps) {
  const generatedName = useId();
  const isReadOnly = readOnly || !onChange;

  if (isReadOnly) {
    return (
      <span
        role="img"
        aria-label={`${value} out of 5 stars`}
        className="inline-flex items-center gap-0.5"
      >
        {ratings.map((rating) => (
          <Star
            key={rating}
            aria-hidden="true"
            className={cn(
              "size-4",
              rating <= value
                ? "fill-amber-400 text-amber-400"
                : "text-gray-300 dark:text-gray-600",
            )}
          />
        ))}
      </span>
    );
  }

  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1">
      {ratings.map((rating) => (
        <label key={rating} className="cursor-pointer rounded-sm">
          <input
            type="radio"
            name={name ?? generatedName}
            value={rating}
            checked={value === rating}
            onChange={() => onChange(rating)}
            onBlur={onBlur}
            disabled={disabled}
            aria-label={`${rating} ${rating === 1 ? "star" : "stars"}`}
            className="peer sr-only"
          />
          <Star
            aria-hidden="true"
            className={cn(
              "size-7 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2",
              rating <= value
                ? "fill-amber-400 text-amber-400"
                : "text-gray-300 hover:text-amber-300 dark:text-gray-600",
            )}
          />
        </label>
      ))}
    </div>
  );
}
