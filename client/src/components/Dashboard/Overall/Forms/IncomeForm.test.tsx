import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { useFormContext } from "react-hook-form";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useUserPreferences from "@/hooks/users/useUserPreferences";
import { ExpenseForm } from "./ExpenseForm";
import { IncomeForm } from "./IncomeForm";

const { mutationOptions, invalidateQueries, mutate } = vi.hoisted(() => ({
  mutationOptions: {} as {
    onSuccess?: (
      _data: unknown,
      variables: {
        amount: number;
        currency: string;
        categoryId: number;
        isRecurring?: boolean;
        description?: string;
      },
    ) => Promise<void>;
    onError?: (error: Error) => void;
  },
  invalidateQueries: vi.fn(),
  mutate: vi.fn(),
}));

vi.mock("@/api/users/transactions/createNewTransaction", () => ({
  default: vi.fn(),
}));

vi.mock("@/hooks/users/useUserPreferences", () => ({
  default: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: typeof mutationOptions) => {
    Object.assign(mutationOptions, options);
    return {
      mutate,
      isPending: false,
    };
  },
  useQueryClient: () => ({ invalidateQueries }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: { balances: { getCurrentBalance: { queryKey: () => ["balance"] } } },
}));

vi.mock("@/components/ui/amount-input", () => ({
  AmountInput: ({ value, onChange }: { value?: number; onChange: (value: number) => void }) => (
    <input
      aria-label="amount"
      type="number"
      value={value ?? ""}
      onChange={(event) => {
        const inputValue = event.currentTarget.value;
        const parsedValue = inputValue ? Number(inputValue) : undefined;
        if (parsedValue !== undefined && Number.isFinite(parsedValue)) onChange(parsedValue);
      }}
    />
  ),
}));
vi.mock("@/components/ui/date-picker", () => ({ DatePicker: () => <div /> }));
vi.mock("@/components/ui/dialog", () => ({
  DialogFooter: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/ui/field", () => ({
  Field: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  FieldError: () => null,
  FieldGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/ui/input", () => ({
  Input: (props: ComponentProps<"input">) => <input {...props} />,
}));
vi.mock("@/components/ui/label", () => ({
  Label: ({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) => (
    <label htmlFor={htmlFor}>{children}</label>
  ),
}));
vi.mock("@/components/ui/switch", () => ({ Switch: () => <button type="button" /> }));
vi.mock("./Selectors/IncomeSelector", () => ({
  default: () => {
    const { setValue } = useFormContext<{ categoryId: number }>();
    return (
      <button type="button" onClick={() => setValue("categoryId", 1)}>
        Select income category
      </button>
    );
  },
}));
vi.mock("./Selectors/ExpenseSelector", () => ({
  default: () => {
    const { setValue } = useFormContext<{ categoryId: number }>();
    return (
      <button type="button" onClick={() => setValue("categoryId", 2)}>
        Select expense category
      </button>
    );
  },
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const mockUseUserPreferences = vi.mocked(useUserPreferences);

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  mutationOptions.onSuccess = undefined;
  mutationOptions.onError = undefined;
  mutate.mockImplementation(() => mutationOptions.onError?.(new Error("Request failed")));
  mutate.mockClear();
  invalidateQueries.mockReset();
  mockUseUserPreferences.mockReturnValue({
    data: { preferences: { currency: "USD" } },
    isLoading: false,
    isError: false,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("transaction forms", () => {
  it("invalidates the income breakdown after a successful submission", async () => {
    render(<IncomeForm onClose={vi.fn()} />);

    await mutationOptions.onSuccess?.(undefined, {
      amount: 100,
      currency: "USD",
      categoryId: 1,
      isRecurring: false,
    });

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["incomeBreakdown"] });
  });

  it("keeps submitted values and stays open when saving fails", async () => {
    const onClose = vi.fn();
    const { container } = render(<IncomeForm onClose={onClose} />);

    fireEvent.change(screen.getByLabelText("amount"), { target: { value: "42" } });
    fireEvent.change(screen.getByLabelText("Description (optional)"), {
      target: { value: "Paycheck" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Select income category" }));
    fireEvent.submit(container.querySelector("form") as HTMLFormElement);

    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText("amount")).toHaveValue(42);
    expect(screen.getByLabelText("Description (optional)")).toHaveValue("Paycheck");
  });

  it("keeps expense values and stays open when saving fails", async () => {
    const onClose = vi.fn();
    const { container } = render(<ExpenseForm onClose={onClose} />);

    fireEvent.change(screen.getByLabelText("amount"), { target: { value: "18" } });
    fireEvent.change(screen.getByLabelText("Description (optional)"), {
      target: { value: "Lunch" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Select expense category" }));
    fireEvent.submit(container.querySelector("form") as HTMLFormElement);

    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText("amount")).toHaveValue(18);
    expect(screen.getByLabelText("Description (optional)")).toHaveValue("Lunch");
  });
});
