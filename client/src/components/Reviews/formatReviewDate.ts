const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export default function formatReviewDate(date: string) {
  return dateFormatter.format(new Date(date));
}
