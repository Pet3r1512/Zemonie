import type { FormEvent, ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SidebarFooter from "./SidebarFooter";

const { logout } = vi.hoisted(() => ({ logout: vi.fn() }));

vi.mock("@/hooks/useLogOut", () => ({ useLogout: () => ({ logout }) }));
vi.mock("@/components/Reviews/ReviewDialog", () => ({
  default: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="Review Zemonie dialog" /> : null,
}));
vi.mock("@/hooks/useCurrentUrl", () => ({ useCurrentUrl: () => ({ currUrl: "/dashboard" }) }));
vi.mock("@/components/ui/sidebar", () => ({
  SidebarMenuButton: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children?: ReactNode }) => <a href={to}>{children}</a>,
}));

describe("SidebarFooter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders Log Out as a button that calls logout without a link", async () => {
    const user = userEvent.setup();
    render(<SidebarFooter currUrl="/dashboard" />);

    expect(screen.queryByRole("link", { name: "Log Out" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Log Out" }));

    expect(logout).toHaveBeenCalledOnce();
  });

  it("allows keyboard logout without submitting a containing form", async () => {
    const user = userEvent.setup();
    const submit = vi.fn((event: FormEvent) => event.preventDefault());
    render(
      <form onSubmit={submit}>
        <SidebarFooter currUrl="/dashboard" />
      </form>,
    );

    screen.getByRole("button", { name: "Log Out" }).focus();
    await user.keyboard("{Enter}");

    expect(logout).toHaveBeenCalledOnce();
    expect(submit).not.toHaveBeenCalled();
  });

  it.each([
    ["Settings", "/dashboard/settings"],
    ["Profile", "/dashboard/profile"],
  ])("keeps %s as a navigation link", (label, href) => {
    render(<SidebarFooter currUrl="/dashboard" />);

    expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", href);
  });
});
