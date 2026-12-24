import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ReviewList from "./ReviewList";
import type { PublicReview } from "./types";

const { listPublicFeedback, queryOptions } = vi.hoisted(() => ({
  listPublicFeedback: vi.fn(),
  queryOptions: vi.fn(),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    reviews: {
      listPublicFeedback: { queryOptions },
    },
  },
}));

vi.mock("@/components/ui/avatar", () => ({
  Avatar: ({ children, ...props }: { children: ReactNode }) => <div {...props}>{children}</div>,
  AvatarImage: (props: { src?: string; alt?: string }) => <img {...props} />,
  AvatarFallback: ({ children, ...props }: { children: ReactNode }) => (
    <div data-testid="avatar-fallback" {...props}>
      {children}
    </div>
  ),
}));

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

function makeReview(overrides: Partial<PublicReview>): PublicReview {
  return {
    id: "review-1",
    rating: 5,
    feedback: "Zemonie makes budgeting simple.",
    createdAt: "2026-12-01T12:00:00.000Z",
    author: { displayName: "Ada Lovelace", avatar: "fox" },
    ...overrides,
  };
}

describe("ReviewList", () => {
  beforeEach(() => {
    queryOptions.mockReset();
    listPublicFeedback.mockReset();
    queryOptions.mockImplementation((reviewIds: string[]) => ({
      queryKey: ["reviews", "public", reviewIds],
      queryFn: () => listPublicFeedback(reviewIds),
    }));
  });

  it("requests curated IDs and renders shortened attribution and Anonymous authors", async () => {
    const reviewIds = ["review-1", "review-2", "rating-only"];
    listPublicFeedback.mockResolvedValue([
      makeReview({}),
      makeReview({
        id: "review-2",
        rating: 4,
        feedback: "Private by design.",
        author: null,
      }),
      makeReview({ id: "rating-only", feedback: "" }),
    ]);
    render(<ReviewList reviewIds={reviewIds} />, { wrapper });

    expect(await screen.findByRole("heading", { name: "What users say" })).toBeInTheDocument();
    expect(queryOptions).toHaveBeenCalledWith(reviewIds);
    expect(listPublicFeedback).toHaveBeenCalledWith(reviewIds);
    expect(screen.getByText("Ada")).toBeInTheDocument();
    expect(screen.queryByText("Ada Lovelace")).not.toBeInTheDocument();
    expect(screen.getByText("Anonymous")).toBeInTheDocument();
    expect(screen.getByText("Private by design.")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getAllByTestId("avatar-fallback")).toHaveLength(1);
  });

  it("renders remote profile images with a fallback when an author provides one", async () => {
    listPublicFeedback.mockResolvedValue([
      makeReview({ author: { displayName: "Ada", avatar: "https://example.com/ada.png" } }),
    ]);
    const { container } = render(<ReviewList reviewIds={["review-1"]} />, { wrapper });

    expect(await screen.findByText("Ada")).toBeInTheDocument();
    await waitFor(() =>
      expect(container.querySelector("img")).toHaveAttribute("src", "https://example.com/ada.png"),
    );
    expect(screen.getByTestId("avatar-fallback")).toBeInTheDocument();
  });

  it("renders a rating, creation date, and fallback attribution for a blank author name", async () => {
    const createdAt = "2026-12-01T12:00:00.000Z";
    listPublicFeedback.mockResolvedValue([
      makeReview({ createdAt, rating: 1, author: { displayName: "   ", avatar: null } }),
    ]);
    render(<ReviewList reviewIds={["review-1"]} />, { wrapper });

    const article = await screen.findByRole("article", { name: "Review by User" });
    const card = within(article);
    expect(card.getByRole("img", { name: "1 out of 5 stars" })).toBeInTheDocument();
    expect(article.querySelector("time")).toHaveAttribute("datetime", createdAt);
    expect(card.getByTestId("avatar-fallback")).toBeInTheDocument();
  });

  it("hides the section without fetching when the curated list is empty", async () => {
    const { container } = render(<ReviewList />, { wrapper });

    expect(queryOptions).toHaveBeenCalledWith([]);
    expect(listPublicFeedback).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
    expect(screen.queryByRole("heading", { name: "What users say" })).not.toBeInTheDocument();
  });

  it("hides the section when the API returns no reviews", async () => {
    listPublicFeedback.mockResolvedValue([]);
    const { container } = render(<ReviewList reviewIds={["missing"]} />, { wrapper });

    await waitFor(() => expect(listPublicFeedback).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(screen.queryByRole("heading", { name: "What users say" })).not.toBeInTheDocument();
  });

  it("hides the section when every review is rating-only", async () => {
    listPublicFeedback.mockResolvedValue([makeReview({ feedback: "" })]);
    const { container } = render(<ReviewList reviewIds={["rating-only"]} />, { wrapper });

    await waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(screen.queryByRole("heading", { name: "What users say" })).not.toBeInTheDocument();
  });
});
