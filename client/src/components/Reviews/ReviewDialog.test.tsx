import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ReviewDialog from "./ReviewDialog";
import type { OwnReview } from "./types";

const { getMine, getMineKey, useSession } = vi.hoisted(() => ({
  getMine: vi.fn(),
  getMineKey: vi.fn(() => [["reviews", "getMine"], {}]),
  useSession: vi.fn(),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    reviews: {
      getMine: {
        queryOptions: () => ({ queryKey: getMineKey(), queryFn: getMine }),
        queryKey: getMineKey,
      },
    },
  },
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession },
}));

vi.mock("./ReviewForm", () => ({
  default: ({ review }: { review?: OwnReview }) => (
    <div>{review ? `Editing ${review.id}` : "Create review form"}</div>
  ),
}));

const ownReview: OwnReview = {
  id: "review-1",
  rating: 4,
  feedback: "Helpful and simple",
  showFeedback: true,
  isAnonymous: false,
  createdAt: "2026-12-01T12:00:00.000Z",
  updatedAt: "2026-12-01T12:00:00.000Z",
};

function renderDialog(open = true) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onOpenChange = vi.fn();
  const ui = (isOpen: boolean) => (
    <QueryClientProvider client={queryClient}>
      <ReviewDialog open={isOpen} onOpenChange={onOpenChange} />
    </QueryClientProvider>
  );
  const result = render(ui(open));
  return { ...result, rerenderOpen: (isOpen: boolean) => result.rerender(ui(isOpen)) };
}

describe("ReviewDialog", () => {
  beforeEach(() => {
    getMine.mockReset();
    useSession.mockReturnValue({ data: { user: { id: "user-1" } } });
  });

  it("fetches getMine only when opened", async () => {
    getMine.mockResolvedValue({ reviews: [] });
    const { rerenderOpen } = renderDialog(false);

    expect(getMine).not.toHaveBeenCalled();
    rerenderOpen(true);

    expect(await screen.findByText("Create review form")).toBeInTheDocument();
    expect(getMine).toHaveBeenCalledTimes(1);
  });

  it("requests reviews when opened before the session resolves", async () => {
    useSession.mockReturnValue({ data: null });
    getMine.mockResolvedValue({ reviews: [] });
    renderDialog();

    expect(await screen.findByText("Create review form")).toBeInTheDocument();
    expect(getMine).toHaveBeenCalledTimes(1);
  });

  it("always shows create mode alongside previous reviews", async () => {
    getMine.mockResolvedValue({ reviews: [ownReview] });
    renderDialog();

    expect(await screen.findByText("Create review form")).toBeInTheDocument();
    expect(screen.getByText("Helpful and simple")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit review review-1" })).toBeInTheDocument();
    expect(screen.queryByText(/cooldown|submit another review/)).not.toBeInTheDocument();
  });

  it("shows the edited timestamp for updated reviews", async () => {
    getMine.mockResolvedValue({
      reviews: [{ ...ownReview, updatedAt: "2026-12-02T12:00:00.000Z" }],
    });
    renderDialog();

    expect(await screen.findByText(/Edited/)).toBeInTheDocument();
    expect(document.querySelector('time[datetime="2026-12-02T12:00:00.000Z"]')).toHaveTextContent(
      "Dec 2, 2026",
    );
  });

  it("opens an existing review for editing", async () => {
    const user = userEvent.setup();
    getMine.mockResolvedValue({ reviews: [ownReview] });
    renderDialog();

    await user.click(await screen.findByRole("button", { name: "Edit review review-1" }));

    expect(await screen.findByText("Editing review-1")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Edit your review" })).toBeInTheDocument();
  });

  it("does not show a previous user's cached reviews after an account switch", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    getMine.mockResolvedValueOnce({ reviews: [ownReview] }).mockResolvedValueOnce({ reviews: [] });

    const view = render(
      <QueryClientProvider client={queryClient}>
        <ReviewDialog open onOpenChange={vi.fn()} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Helpful and simple")).toBeInTheDocument();

    useSession.mockReturnValue({ data: { user: { id: "user-2" } } });
    view.rerender(
      <QueryClientProvider client={queryClient}>
        <ReviewDialog open onOpenChange={vi.fn()} />
      </QueryClientProvider>,
    );

    expect(screen.queryByText("Helpful and simple")).not.toBeInTheDocument();
    expect(await screen.findByText("Create review form")).toBeInTheDocument();
    expect(getMine).toHaveBeenCalledTimes(2);
  });

  it("resets edit mode when the signed-in user changes", async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    getMine.mockResolvedValueOnce({ reviews: [ownReview] }).mockResolvedValueOnce({ reviews: [] });
    const view = render(
      <QueryClientProvider client={queryClient}>
        <ReviewDialog open onOpenChange={vi.fn()} />
      </QueryClientProvider>,
    );

    await user.click(await screen.findByRole("button", { name: "Edit review review-1" }));
    expect(await screen.findByText("Editing review-1")).toBeInTheDocument();

    useSession.mockReturnValue({ data: { user: { id: "user-2" } } });
    view.rerender(
      <QueryClientProvider client={queryClient}>
        <ReviewDialog open onOpenChange={vi.fn()} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Create review form")).toBeInTheDocument();
    expect(screen.queryByText("Editing review-1")).not.toBeInTheDocument();
    expect(screen.queryByText("Helpful and simple")).not.toBeInTheDocument();
  });
});
