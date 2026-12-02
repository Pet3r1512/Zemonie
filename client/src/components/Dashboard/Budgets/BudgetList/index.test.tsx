import { describe, it } from "vitest";
import { BudgetDuration, BudgetResponseType } from "./types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import BudgetListContainer from ".";
import getBudgets from "@/api/dashboard/budget/getBudgets";
import { Currency } from "@/api/users/createBalance";

vi.mock("@/api/dashboard/budget/getBudgets", () => ({
  default: vi.fn(),
}));

const mockBudgets: BudgetResponseType[] = [
  {
    id: "cmw0g7qxf0000psp7vcgf80bw",
    userId: "mockUserId",
    categoryId: 10,
    name: "",
    amount: 500,
    currency: Currency.AUD,
    duration: BudgetDuration.MONTH_1,
    isRecurring: true,
    isRollOver: false,
    startDate: "2026-11-01T00:00:00.000Z",
    endDate: "2026-11-30T12:00:00.000Z",
    createdAt: "2026-11-03T08:51:20.211Z",
    updatedAt: "2026-11-03T08:51:20.211Z",
    spentAmount: 0,
    parentBudgetId: "",
  },
  {
    id: "cmw0g7qxf0000psp7vcgf80bw",
    userId: "mockUserId",
    categoryId: 8,
    name: "",
    amount: 1000,
    currency: Currency.AUD,
    duration: BudgetDuration.MONTH_1,
    isRecurring: true,
    isRollOver: false,
    startDate: "2026-11-01T00:00:00.000Z",
    endDate: "2026-11-30T12:00:00.000Z",
    createdAt: "2026-11-03T08:51:20.211Z",
    updatedAt: "2026-11-03T08:51:20.211Z",
    spentAmount: 250,
    parentBudgetId: "",
  },
];

const renderBudgetList = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <BudgetListContainer />
    </QueryClientProvider>,
  );
};

describe("Budget List tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(getBudgets).mockReset();
    vi.stubGlobal(
      "matchMedia",
      vi.fn((media: string) => ({
        matches: false,
        media,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );

    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise(() => {}));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("should render skeleton while waiting for budget response", () => {
    vi.mocked(getBudgets).mockImplementation(() => new Promise(() => {}));

    renderBudgetList();

    expect(screen.getByTestId("skeleton")).toBeInTheDocument();
  });

  it("should render correct section and title", async () => {
    vi.mocked(getBudgets).mockResolvedValue({ budgets: { budgets: mockBudgets } });

    renderBudgetList();

    expect(
      await screen.findByRole("region", {
        name: "BudgetListContainer",
      }),
    ).toBeInTheDocument();

    expect(await screen.findByText("Budget By Category")).toBeInTheDocument();
  });

  it("should render the empty state when there are no budgets", async () => {
    vi.mocked(getBudgets).mockResolvedValue({ budgets: { budgets: [] } });

    renderBudgetList();

    expect(await screen.findByText("You have no budget.")).toBeInTheDocument();
  });

  it("should render 1 BudgetItem for each Budget", async () => {
    vi.mocked(getBudgets).mockResolvedValue({ budgets: { budgets: mockBudgets } });

    renderBudgetList();

    const budgetItems = await screen.findAllByLabelText("budget-item");

    expect(budgetItems).toHaveLength(mockBudgets.length);
  });

  it("provides a separate action to open budget details", async () => {
    vi.mocked(getBudgets).mockResolvedValue({ budgets: { budgets: mockBudgets } });

    renderBudgetList();
    fireEvent.click((await screen.findAllByRole("button", { name: "View budget details" }))[0]);

    expect(await screen.findByText("Duration")).toBeInTheDocument();
  });

  it("opens the transaction breakdown without opening budget details", async () => {
    vi.mocked(getBudgets).mockResolvedValue({ budgets: { budgets: mockBudgets } });

    renderBudgetList();
    fireEvent.click(
      (await screen.findAllByRole("button", { name: "View budget transactions" }))[0],
    );

    expect(await screen.findByText("Budget Breakdown")).toBeInTheDocument();
    expect(screen.queryByText("Duration")).not.toBeInTheDocument();
  });

  it("shows only the budget's transactions with amounts and dates", async () => {
    vi.mocked(getBudgets).mockResolvedValue({
      budgets: {
        budgets: [mockBudgets[0]],
        transactions: [
          {
            id: "transaction-in-budget",
            userId: "mockUserId",
            categoryId: 10,
            amount: 125,
            currency: Currency.AUD,
            createdAt: "2026-11-15T12:30:00.000Z",
            description: "Fuel",
            parentTransactionId: null,
          },
          {
            id: "transaction-without-description",
            userId: "mockUserId",
            categoryId: 10,
            amount: 15,
            currency: Currency.AUD,
            createdAt: "2026-11-10T09:00:00.000Z",
            description: null,
            parentTransactionId: null,
          },
          {
            id: "transaction-other-category",
            userId: "mockUserId",
            categoryId: 8,
            amount: 40,
            currency: Currency.AUD,
            createdAt: "2026-11-15T12:30:00.000Z",
            description: "Lunch",
            parentTransactionId: null,
          },
          {
            id: "transaction-outside-budget",
            userId: "mockUserId",
            categoryId: 10,
            amount: 20,
            currency: Currency.AUD,
            createdAt: "2026-12-01T12:30:00.000Z",
            description: "Later fuel",
            parentTransactionId: null,
          },
        ],
      },
    });

    renderBudgetList();
    fireEvent.click(await screen.findByRole("button", { name: "View budget transactions" }));

    expect(await screen.findByText("Vehicle / Transport • Fuel")).toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getAllByText("Vehicle / Transport")).toHaveLength(2);
    expect(within(dialog).getByText(/140\.00/)).toBeInTheDocument();
    expect(within(dialog).getByText(/125\.00/)).toBeInTheDocument();
    expect(within(dialog).getByText(/15.*2026/)).toBeInTheDocument();
    expect(screen.queryByText(/Lunch/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Later fuel/)).not.toBeInTheDocument();
  });

  it("does not mix currencies in the budget total", async () => {
    vi.mocked(getBudgets).mockResolvedValue({
      budgets: {
        budgets: [mockBudgets[0]],
        transactions: [
          {
            id: "aud-transaction-1",
            categoryId: 10,
            amount: 125,
            currency: Currency.AUD,
            createdAt: "2026-11-15T12:30:00.000Z",
            description: "Fuel",
            parentTransactionId: null,
          },
          {
            id: "aud-transaction-2",
            categoryId: 10,
            amount: 15,
            currency: Currency.AUD,
            createdAt: "2026-11-10T09:00:00.000Z",
            description: "Parking",
            parentTransactionId: null,
          },
          {
            id: "usd-transaction",
            categoryId: 10,
            amount: 77,
            currency: Currency.USD,
            createdAt: "2026-11-12T09:00:00.000Z",
            description: "Toll",
            parentTransactionId: null,
          },
        ],
      },
    });

    renderBudgetList();
    fireEvent.click(await screen.findByRole("button", { name: "View budget transactions" }));

    const dialog = screen.getByRole("dialog");
    expect(await within(dialog).findByText(/140\.00/)).toBeInTheDocument();
    expect(within(dialog).queryByText(/217\.00/)).not.toBeInTheDocument();
    expect(within(dialog).getByText(/77\.00/)).toBeInTheDocument();
    expect(within(dialog).getByText(/360\.00/)).toBeInTheDocument();
    expect(
      within(dialog).getByText("Excludes 1 transaction in other currencies."),
    ).toBeInTheDocument();

    const budgetCard = screen.getByLabelText("budget-item");
    expect(within(budgetCard).getByText(/140\.00/)).toBeInTheDocument();
    expect(within(budgetCard).queryByText(/217\.00/)).not.toBeInTheDocument();
    expect(within(budgetCard).getByText(/360\.00/)).toBeInTheDocument();
  });

  it("shows the transaction date in the user's timezone", async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone: "Australia/Sydney",
    } as Intl.ResolvedDateTimeFormatOptions);

    vi.mocked(getBudgets).mockResolvedValue({
      budgets: {
        budgets: [mockBudgets[0]],
        transactions: [
          {
            id: "transaction-near-midnight",
            categoryId: 10,
            amount: 42,
            currency: Currency.AUD,
            createdAt: "2026-11-01T15:00:00.000Z",
            description: "Late night",
            parentTransactionId: null,
          },
        ],
      },
    });

    renderBudgetList();
    fireEvent.click(await screen.findByRole("button", { name: "View budget transactions" }));

    expect(await screen.findByText("Vehicle / Transport • Late night")).toBeInTheDocument();
    expect(screen.getByText(/Nov 2, 2026 · 02:00 AM/)).toBeInTheDocument();
  });

  it("labels a transaction from today in the user's timezone", async () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone: "Pacific/Kiritimati",
    } as Intl.ResolvedDateTimeFormatOptions);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-11-01T10:30:00Z"));

    vi.mocked(getBudgets).mockResolvedValue({
      budgets: {
        budgets: [mockBudgets[0]],
        transactions: [
          {
            id: "transaction-today",
            categoryId: 10,
            amount: 42,
            currency: Currency.AUD,
            createdAt: "2026-11-01T10:30:00.000Z",
            description: "Late night",
            parentTransactionId: null,
          },
        ],
      },
    });

    renderBudgetList();
    fireEvent.click(await screen.findByRole("button", { name: "View budget transactions" }));

    expect(await screen.findByText("Vehicle / Transport • Late night")).toBeInTheDocument();
    expect(screen.getByText(/Today · 12:30 AM/)).toBeInTheDocument();
  });

  it("uses only the lightswind tooltips on the budget actions", async () => {
    vi.mocked(getBudgets).mockResolvedValue({
      budgets: { budgets: mockBudgets, transactions: [] },
    });

    renderBudgetList();
    const detailsButton = (
      await screen.findAllByRole("button", { name: "View budget details" })
    )[0];
    const breakdownButton = (
      await screen.findAllByRole("button", { name: "View budget transactions" })
    )[0];

    expect(detailsButton).not.toHaveAttribute("title");
    expect(breakdownButton).not.toHaveAttribute("title");

    fireEvent.mouseEnter(detailsButton);
    expect(await screen.findByText("View Details")).toBeInTheDocument();

    fireEvent.mouseEnter(breakdownButton);
    expect(await screen.findByText("Transactions Breakdown")).toBeInTheDocument();
  });

  it("anchors the breakdown tooltip to its trigger button", async () => {
    vi.mocked(getBudgets).mockResolvedValue({
      budgets: { budgets: mockBudgets, transactions: [] },
    });

    renderBudgetList();
    const breakdownButton = (
      await screen.findAllByRole("button", {
        name: "View budget transactions",
      })
    )[0];
    const triggerRectSpy = vi.spyOn(breakdownButton, "getBoundingClientRect");

    fireEvent.mouseEnter(breakdownButton);

    expect(await screen.findByText("Transactions Breakdown")).toBeInTheDocument();
    await waitFor(() => expect(triggerRectSpy).toHaveBeenCalled());
  });

  it("hides the breakdown tooltip when the drawer opens", async () => {
    vi.mocked(getBudgets).mockResolvedValue({
      budgets: { budgets: mockBudgets, transactions: [] },
    });

    renderBudgetList();
    const breakdownButton = (
      await screen.findAllByRole("button", {
        name: "View budget transactions",
      })
    )[0];
    fireEvent.mouseEnter(breakdownButton);

    expect(await screen.findByText("Transactions Breakdown")).toBeInTheDocument();
    fireEvent.click(breakdownButton);

    expect(await screen.findByText("Budget Breakdown")).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByText("Transactions Breakdown")).not.toBeInTheDocument();
    });
  });

  it("cancels a pending tooltip when the breakdown drawer opens", async () => {
    vi.mocked(getBudgets).mockResolvedValue({
      budgets: { budgets: mockBudgets, transactions: [] },
    });

    renderBudgetList();
    const breakdownButton = (
      await screen.findAllByRole("button", {
        name: "View budget transactions",
      })
    )[0];
    fireEvent.mouseEnter(breakdownButton);
    fireEvent.click(breakdownButton);

    expect(await screen.findByText("Budget Breakdown")).toBeInTheDocument();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 350));
    });

    expect(screen.queryByText("Transactions Breakdown")).not.toBeInTheDocument();
  });
});
