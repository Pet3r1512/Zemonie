import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ReviewSummaryBadge from "./ReviewSummaryBadge";

const queryState = vi.hoisted(() => ({
  data: undefined as { averageRating: number | null; ratingCount: number } | undefined,
  isLoading: false,
  isError: false,
}));

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  return { ...actual, useQuery: () => queryState };
});

vi.mock("@/lib/trpc", () => ({
  trpc: {
    reviews: {
      getSummary: { queryOptions: () => ({ queryKey: ["reviews", "summary"] }) },
    },
  },
}));

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient();
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

describe("ReviewSummaryBadge", () => {
  beforeEach(() => {
    queryState.data = undefined;
    queryState.isLoading = false;
    queryState.isError = false;
  });

  it("formats the average to one decimal and highlights the rating and count", () => {
    queryState.data = { averageRating: 4.333, ratingCount: 2 };
    render(<ReviewSummaryBadge />, { wrapper });

    expect(screen.getByRole("status")).toHaveTextContent(/4\.3\s*\/\s*5\s*2\s*reviews/);
    expect(screen.getByText("4.3")).toHaveClass("text-yellow-500");
    expect(screen.getByText("/ 5")).not.toHaveClass("text-yellow-500");
    expect(screen.getByText("2")).toHaveClass("text-yellow-500");
    expect(screen.getByText("reviews")).toHaveClass("ml-1.5");

    const stars = screen.getByRole("img", { name: "4.3 out of 5 stars" });
    expect(stars.children).toHaveLength(5);
    expect(
      Array.from(stars.children).map((star) => star.querySelector("span")?.style.width ?? "0%"),
    ).toEqual(["100%", "100%", "100%", "100%", "33.3%"]);
  });

  it("uses singular review wording", () => {
    queryState.data = { averageRating: 5, ratingCount: 1 };
    render(<ReviewSummaryBadge />, { wrapper });

    expect(screen.getByRole("status")).toHaveTextContent(/5\.0\s*\/\s*5\s*1\s*review/);
  });

  it("shows a zero-review state", () => {
    queryState.data = { averageRating: null, ratingCount: 0 };
    render(<ReviewSummaryBadge />, { wrapper });

    expect(screen.getByRole("status")).toHaveTextContent("No reviews yet");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows a loading state", () => {
    queryState.isLoading = true;
    render(<ReviewSummaryBadge />, { wrapper });

    expect(screen.getByRole("status")).toHaveTextContent("Loading reviews…");
  });

  it("handles a request error", () => {
    queryState.isError = true;
    render(<ReviewSummaryBadge />, { wrapper });

    expect(screen.getByText("Reviews unavailable")).toBeInTheDocument();
  });
});
