import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { AppSidebar } from "./app-sidebar";
import { SidebarProvider } from "./sidebar";

vi.mock("@/components/Reviews/ReviewDialog", () => ({
  default: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="Review Zemonie dialog" /> : null,
}));

vi.mock("@/hooks/useCurrentUrl", () => ({
  useCurrentUrl: () => ({ currUrl: "/dashboard" }),
}));

vi.mock("@/hooks/useLogOut", () => ({
  useLogout: () => ({ logout: vi.fn() }),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

describe("AppSidebar review action", () => {
  it("places the bordered review action above Settings and opens the review dialog", async () => {
    const user = userEvent.setup();
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <SidebarProvider>
          <AppSidebar />
        </SidebarProvider>
      </QueryClientProvider>,
    );

    const reviewButton = screen.getByRole("button", { name: "Review Zemonie" });
    const settingsLink = screen.getByRole("link", { name: "Settings" });

    expect(reviewButton).toHaveClass("border-2");
    expect(
      reviewButton.compareDocumentPosition(settingsLink) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText("FEEDBACK")).not.toBeInTheDocument();

    await user.click(reviewButton);

    expect(screen.getByRole("dialog", { name: "Review Zemonie dialog" })).toBeInTheDocument();
  });
});
