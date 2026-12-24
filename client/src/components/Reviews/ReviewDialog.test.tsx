import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useRef, useState } from "react";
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

vi.mock("./ReviewForm", async () => {
  const { useId } = await import("react");
  return {
    default: ({ review }: { review?: OwnReview }) => {
      const instanceId = useId();
      return (
        <div data-testid="review-form" data-instance={instanceId}>
          {review ? `Editing ${review.id}` : "Create review form"}
        </div>
      );
    },
  };
});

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

function ReviewDialogLauncher() {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button ref={trigger} onClick={() => setOpen(true)}>
        Open reviews
      </button>
      <ReviewDialog open={open} onOpenChange={setOpen} returnFocusRef={trigger} />
    </>
  );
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

  it("lets users retry a failed review history request", async () => {
    const user = userEvent.setup();
    getMine.mockRejectedValueOnce(new Error("Request failed")).mockResolvedValueOnce({
      reviews: [ownReview],
    });
    renderDialog();

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your reviews");
    expect(screen.queryByText("Create review form")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Helpful and simple")).toBeInTheDocument();
    expect(screen.getByText("Create review form")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(getMine).toHaveBeenCalledTimes(2);
  });

  it("returns focus to the launcher and clears edit mode when dismissed with Escape", async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    getMine.mockResolvedValue({ reviews: [ownReview] });
    render(
      <QueryClientProvider client={queryClient}>
        <ReviewDialogLauncher />
      </QueryClientProvider>,
    );
    const launcher = screen.getByRole("button", { name: "Open reviews" });

    await user.click(launcher);
    await user.click(await screen.findByRole("button", { name: "Edit review review-1" }));
    expect(screen.getByRole("dialog", { name: "Edit your review" })).toBeInTheDocument();

    await user.keyboard("{Escape}");

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(launcher).toHaveFocus());

    await user.keyboard("{Enter}");

    expect(await screen.findByText("Create review form")).toBeInTheDocument();
    expect(screen.queryByText("Editing review-1")).not.toBeInTheDocument();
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

  it("remounts the form when the dialog is closed and reopened", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    getMine.mockResolvedValue({ reviews: [] });
    const onOpenChange = vi.fn();
    const ui = (isOpen: boolean) => (
      <QueryClientProvider client={queryClient}>
        <ReviewDialog open={isOpen} onOpenChange={onOpenChange} />
      </QueryClientProvider>
    );
    const view = render(ui(true));

    expect(await screen.findByText("Create review form")).toBeInTheDocument();
    const firstInstance = screen.getByTestId("review-form").getAttribute("data-instance");

    view.rerender(ui(false));
    view.rerender(ui(true));

    await waitFor(() =>
      expect(screen.getByTestId("review-form").getAttribute("data-instance")).not.toBe(
        firstInstance,
      ),
    );
  });
});
