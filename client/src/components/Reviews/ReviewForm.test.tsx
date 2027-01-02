import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ReviewForm from "./ReviewForm";
import type { OwnReview } from "./types";

const { createReview, updateReview, deleteReview } = vi.hoisted(() => ({
  createReview: vi.fn(),
  updateReview: vi.fn(),
  deleteReview: vi.fn(),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: {
    reviews: {
      getSummary: { queryKey: () => ["reviews", "summary"] },
      listPublicFeedback: { queryKey: () => ["reviews", "public"] },
      getMine: { queryKey: () => ["reviews", "mine"] },
      create: { mutationOptions: () => ({ mutationFn: createReview }) },
      updateMine: { mutationOptions: () => ({ mutationFn: updateReview }) },
      deleteMine: { mutationOptions: () => ({ mutationFn: deleteReview }) },
    },
  },
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function renderForm(review?: OwnReview) {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
  const onSaved = vi.fn();
  const result = render(
    <QueryClientProvider client={queryClient}>
      <ReviewForm review={review} onSaved={onSaved} />
    </QueryClientProvider>,
  );
  return { ...result, invalidateQueries, onSaved };
}

const ownReview: OwnReview = {
  id: "review-1",
  rating: 2,
  feedback: "Original feedback",
  showFeedback: true,
  isAnonymous: false,
  createdAt: "2026-12-01T12:00:00.000Z",
  updatedAt: "2026-12-01T12:00:00.000Z",
};

describe("ReviewForm", () => {
  beforeEach(() => {
    createReview.mockReset().mockResolvedValue({ success: true });
    updateReview.mockReset().mockResolvedValue({ success: true });
    deleteReview.mockReset().mockResolvedValue({ success: true });
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
  });

  it("keeps feedback at the base font size on touch screens, including landscape", () => {
    renderForm();

    expect(screen.getByRole("textbox", { name: "Feedback (optional)" })).toHaveClass(
      "text-base",
      "md:pointer-fine:text-sm",
    );
  });

  it("requires a rating", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("button", { name: "Submit review" }));

    expect(await screen.findByText("Please select a rating")).toBeInTheDocument();
    expect(createReview).not.toHaveBeenCalled();
  });

  it("requires consent when feedback is non-empty", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.click(screen.getByRole("radio", { name: "4 stars" }));
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Feedback (optional)"), "Useful app");
    await user.click(screen.getByRole("button", { name: "Submit review" }));

    expect(
      await screen.findByText("Consent is required to submit written feedback"),
    ).toBeInTheDocument();
    expect(createReview).not.toHaveBeenCalled();
  });

  it("enforces the 500-character limit", async () => {
    const user = userEvent.setup();
    renderForm();
    const feedback = screen.getByLabelText("Feedback (optional)");

    expect(feedback).toHaveAttribute("maxLength", "500");
    fireEvent.change(feedback, { target: { value: "a".repeat(501) } });
    await user.click(screen.getByRole("radio", { name: "5 stars" }));
    await user.click(screen.getByRole("button", { name: "Submit review" }));

    expect(await screen.findByText("Feedback must be 500 characters or fewer")).toBeInTheDocument();
    expect(createReview).not.toHaveBeenCalled();
  });

  it("submits consented feedback with anonymous attribution and invalidates review queries", async () => {
    const user = userEvent.setup();
    const { invalidateQueries, onSaved } = renderForm();
    const anonymous = screen.getByRole("switch", { name: "Post anonymously" });
    expect(anonymous).not.toBeChecked();

    await user.click(screen.getByRole("radio", { name: "5 stars" }));
    await user.type(screen.getByLabelText("Feedback (optional)"), "Great app");
    await user.click(screen.getByRole("checkbox", { name: /feedback being shown publicly/i }));
    await user.click(anonymous);
    await user.click(screen.getByRole("button", { name: "Submit review" }));

    await waitFor(() =>
      expect(createReview).toHaveBeenCalledWith(
        {
          rating: 5,
          feedback: "Great app",
          showFeedback: true,
          isAnonymous: true,
        },
        expect.anything(),
      ),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith("Thanks for your review!");
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["reviews", "summary"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["reviews", "public"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["reviews", "mine"] });
  });

  it("does not call onSaved for an earlier form after it unmounts", async () => {
    const user = userEvent.setup();
    let resolveCreate!: (value: unknown) => void;
    createReview.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
    );
    const first = renderForm();

    await user.click(screen.getByRole("radio", { name: "5 stars" }));
    await user.click(screen.getByRole("button", { name: "Submit review" }));
    await waitFor(() => expect(createReview).toHaveBeenCalled());
    first.unmount();

    const second = renderForm();
    resolveCreate({ success: true });

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Thanks for your review!"));
    expect(first.onSaved).not.toHaveBeenCalled();
    expect(second.onSaved).not.toHaveBeenCalled();
  });

  it("keeps the form available and shows an error when submission fails", async () => {
    const user = userEvent.setup();
    createReview.mockRejectedValueOnce(new Error("Server unavailable"));
    const { onSaved } = renderForm();

    await user.click(screen.getByRole("radio", { name: "3 stars" }));
    await user.click(screen.getByRole("button", { name: "Submit review" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Server unavailable"));
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole("radio", { name: "3 stars" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Submit review" })).toBeEnabled();
  });

  it("uses updateMine with the review id when editing", async () => {
    const user = userEvent.setup();
    const { invalidateQueries, onSaved } = renderForm(ownReview);

    expect(screen.getByRole("radio", { name: "2 stars" })).toBeChecked();
    await user.click(screen.getByRole("radio", { name: "4 stars" }));
    await user.click(screen.getByRole("button", { name: "Save review" }));

    await waitFor(() =>
      expect(updateReview).toHaveBeenCalledWith(
        {
          reviewId: "review-1",
          rating: 4,
          feedback: "Original feedback",
          showFeedback: true,
          isAnonymous: false,
        },
        expect.anything(),
      ),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith("Review updated");
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["reviews", "summary"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["reviews", "public"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["reviews", "mine"] });
    expect(createReview).not.toHaveBeenCalled();
  });

  it("removes public feedback when an edit leaves only whitespace", async () => {
    const user = userEvent.setup();
    renderForm(ownReview);

    await user.clear(screen.getByLabelText("Feedback (optional)"));
    await user.type(screen.getByLabelText("Feedback (optional)"), "   ");
    expect(
      screen.queryByRole("checkbox", { name: /feedback being shown publicly/i }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save review" }));

    await waitFor(() =>
      expect(updateReview).toHaveBeenCalledWith(
        {
          reviewId: ownReview.id,
          rating: ownReview.rating,
          feedback: undefined,
          showFeedback: false,
          isAnonymous: false,
        },
        expect.anything(),
      ),
    );
  });

  it("prevents another save or a delete while an update is pending", async () => {
    const user = userEvent.setup();
    let finishUpdate!: () => void;
    updateReview.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishUpdate = resolve;
        }),
    );
    const { onSaved } = renderForm(ownReview);

    await user.click(screen.getByRole("button", { name: "Save review" }));

    const save = await screen.findByRole("button", { name: "Saving…" });
    const remove = screen.getByRole("button", { name: "Delete review" });
    expect(save).toBeDisabled();
    expect(remove).toBeDisabled();
    await user.click(save);
    await user.click(remove);
    expect(updateReview).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Delete this review permanently?")).not.toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();

    finishUpdate();
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });

  it("asks for confirmation before deleting and supports cancel", async () => {
    const user = userEvent.setup();
    renderForm(ownReview);

    await user.click(screen.getByRole("button", { name: "Delete review" }));
    expect(screen.getByText("Delete this review permanently?")).toBeInTheDocument();
    expect(deleteReview).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Delete this review permanently?")).not.toBeInTheDocument();
    expect(deleteReview).not.toHaveBeenCalled();
  });

  it("deletes the review and refreshes review data", async () => {
    const user = userEvent.setup();
    const { invalidateQueries, onSaved } = renderForm(ownReview);

    await user.click(screen.getByRole("button", { name: "Delete review" }));
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    await waitFor(() =>
      expect(deleteReview).toHaveBeenCalledWith({ reviewId: "review-1" }, expect.anything()),
    );
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith("Review deleted");
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["reviews", "summary"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["reviews", "public"] });
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["reviews", "mine"] });
  });

  it("keeps the form open and reports an error when deletion fails", async () => {
    const user = userEvent.setup();
    deleteReview.mockRejectedValueOnce(new Error("Delete failed"));
    const { onSaved } = renderForm(ownReview);

    await user.click(screen.getByRole("button", { name: "Delete review" }));
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Delete failed"));
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Delete permanently" })).toBeEnabled();
  });
});
