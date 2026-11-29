import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useUserPreferences from "@/hooks/users/useUserPreferences";
import { IncomeBreakdown } from "./IncomeBreakdown";

vi.mock("@/hooks/users/useUserPreferences", () => ({
  default: vi.fn(),
}));

vi.mock("@/components/ui/chart", () => ({
  ChartContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  ChartTooltip: () => null,
}));

vi.mock("recharts", () => ({
  PieChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Pie: ({
    data,
    activeIndex,
    children,
  }: {
    data?: unknown;
    activeIndex?: number;
    children?: ReactNode;
  }) => (
    <div
      data-testid="pie"
      data-active-index={String(activeIndex)}
      data-points={JSON.stringify(data)}
    >
      {children}
    </div>
  ),
  Sector: () => null,
  Label: ({
    content,
  }: {
    content?: (props: { viewBox: { cx: number; cy: number } }) => ReactNode;
  }) => <svg>{content?.({ viewBox: { cx: 100, cy: 100 } })}</svg>,
}));

const mockUseUserPreferences = vi.mocked(useUserPreferences);

beforeEach(() => {
  mockUseUserPreferences.mockReturnValue({
    data: { preferences: { currency: "USD" } },
    isLoading: false,
    isError: false,
  });
});

describe("IncomeBreakdown", () => {
  it("renders the empty state when there is no income", () => {
    render(<IncomeBreakdown data={undefined} />);

    expect(screen.getByText("Income breakdown")).toBeInTheDocument();
    expect(screen.getByText("No income this month")).toBeInTheDocument();
  });

  it("maps income categories and highlights the highest category", () => {
    render(
      <IncomeBreakdown
        data={{
          incomeCategorySummary: [
            { categoryId: 1, _sum: { amount: 5000 } },
            { categoryId: 3, _sum: { amount: 1200 } },
          ],
        }}
      />,
    );

    expect(JSON.parse(screen.getByTestId("pie").getAttribute("data-points") ?? "[]")).toEqual([
      { name: "Salary", value: 5000, fill: "#10b981", categoryId: 1 },
      { name: "Freelance", value: 1200, fill: "#8b5cf6", categoryId: 3 },
    ]);
    expect(screen.getByTestId("pie")).toHaveAttribute("data-active-index", "0");
    expect(screen.getByText("$6,200.00")).toBeInTheDocument();
  });
});
