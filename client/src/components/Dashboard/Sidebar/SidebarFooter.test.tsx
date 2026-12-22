import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SidebarFooter from "./SidebarFooter";

const { logout } = vi.hoisted(() => ({ logout: vi.fn() }));

vi.mock("@/hooks/useLogOut", () => ({ useLogout: () => ({ logout }) }));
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
});
