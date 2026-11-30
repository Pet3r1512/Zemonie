import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import useUserPreferences from "@/hooks/users/useUserPreferences";
import { IncomeForm } from "./IncomeForm";

const { mutationOptions, invalidateQueries } = vi.hoisted(() => ({
  mutationOptions: {} as { onSuccess?: () => Promise<void> },
  invalidateQueries: vi.fn(),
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
    return { mutate: vi.fn() };
  },
  useQueryClient: () => ({ invalidateQueries }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: { balances: { getCurrentBalance: { queryKey: () => ["balance"] } } },
}));

vi.mock("@/components/ui/amount-input", () => ({
  AmountInput: () => <input aria-label="amount" />,
}));
vi.mock("@/components/ui/date-picker", () => ({ DatePicker: () => <div /> }));
vi.mock("@/components/ui/dialog", () => ({ DialogFooter: () => <div /> }));
vi.mock("@/components/ui/field", () => ({
  Field: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  FieldError: () => null,
  FieldGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/ui/input", () => ({ Input: () => <input /> }));
vi.mock("@/components/ui/label", () => ({
  Label: ({ children }: { children: ReactNode }) => <label>{children}</label>,
}));
vi.mock("@/components/ui/switch", () => ({ Switch: () => <button type="button" /> }));
vi.mock("./Selectors/IncomeSelector", () => ({ default: () => <div /> }));

const mockUseUserPreferences = vi.mocked(useUserPreferences);

beforeEach(() => {
  mutationOptions.onSuccess = undefined;
  invalidateQueries.mockReset();
  mockUseUserPreferences.mockReturnValue({
    data: { preferences: { currency: "USD" } },
    isLoading: false,
    isError: false,
  });
});

describe("IncomeForm", () => {
  it("invalidates the income breakdown after a successful submission", async () => {
    render(<IncomeForm onClose={vi.fn()} />);

    await mutationOptions.onSuccess?.();

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ["incomeBreakdown"] });
  });
});
