import createNewTransaction from "@/api/users/transactions/createNewTransaction";
import { AmountInput } from "@/components/ui/amount-input";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { DialogFooter } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import localISOString from "@/helpers/localISOString";
import useUserPreferences from "@/hooks/users/useUserPreferences";
import { usePostHog } from "@posthog/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { Controller, FormProvider, SubmitHandler, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Transaction } from "./IncomeForm";
import ExpenseSelect from "./Selectors/ExpenseSelector";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";

export function ExpenseForm({ onClose }: { onClose: () => void }) {
  const methods = useForm<Transaction>();
  const queryClient = useQueryClient();
  const posthog = usePostHog();
  const { data } = useUserPreferences();
  const { t } = useTranslation();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = methods;

  const mutation = useMutation({
    mutationKey: ["expense"],
    mutationFn: createNewTransaction,
    onError: (error) => {
      console.error(error);
      toast.error(error?.message ?? t("dashboard.forms.expense.failedToAdd"));
    },
    onSuccess: async (_data, variables) => {
      posthog?.capture("expense_added", {
        amount: variables.amount,
        currency: variables.currency,
        category_id: variables.categoryId,
        is_recurring: Boolean(variables.isRecurring),
        has_description: Boolean(variables.description),
      });
      toast.success(t("dashboard.forms.expense.addedSuccessfully"));
      await queryClient.invalidateQueries({
        queryKey: ["transactions"],
      });

      await queryClient.invalidateQueries({
        queryKey: trpc.balances.getCurrentBalance.queryKey(),
      });
      onClose();
      queryClient.invalidateQueries({
        queryKey: ["totalIncomeQuery"],
      });
      queryClient.invalidateQueries({
        queryKey: ["highestExpense"],
      });
      queryClient.invalidateQueries({
        queryKey: ["latestTransactions"],
      });
      queryClient.invalidateQueries({
        queryKey: ["spendingByCategory"],
      });
      queryClient.invalidateQueries({
        queryKey: ["totalExpenses"],
      });
      queryClient.invalidateQueries({
        queryKey: ["last7DaysExpenses"],
      });
      queryClient.invalidateQueries({
        queryKey: ["budgets"],
      });
    },
  });

  const descValue = watch("description");

  const onSubmit: SubmitHandler<Transaction> = async (credentials) => {
    mutation.mutate({
      ...credentials,
      currency: data?.preferences?.currency,
      createdAt: credentials.createdAt ?? localISOString(),
    });
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)}>
        <FieldGroup className="my-8">
          <Field>
            <Label htmlFor="amount">{t("dashboard.forms.expense.amount")}</Label>
            <Controller
              name="amount"
              control={methods.control}
              rules={{
                required: t("dashboard.forms.expense.amountRequired"),
                min: { value: 0.01, message: t("dashboard.forms.expense.amountGreaterThanZero") },
                validate: (v) =>
                  (v !== undefined && v > 0) || t("dashboard.forms.expense.amountGreaterThanZero"),
              }}
              render={({ field }) => (
                <AmountInput
                  id="amount"
                  value={field.value}
                  onChange={(val) => field.onChange(val ?? 0)}
                  onBlur={field.onBlur}
                  currency={data?.preferences?.currency}
                  className="text-5xl! h-24! px-8"
                />
              )}
            />
            <FieldError className="text-red-500" errors={[errors.amount]} />
          </Field>
          <div className="flex gap-4">
            <div className="flex-1">
              <input
                type="hidden"
                {...register("categoryId", {
                  required: t("dashboard.forms.expense.selectExpenseCategory"),
                })}
              />
              <Field>
                <Label htmlFor="source">{t("dashboard.forms.expense.category")}</Label>
                <ExpenseSelect />
                <FieldError className="text-red-500" errors={[errors.categoryId]} />
              </Field>
            </div>
            <div>
              <Label>{t("dashboard.forms.expense.recurred")}</Label>
              <div className="mt-1.5 h-12 flex items-center justify-center">
                <Controller
                  name="isRecurring"
                  control={methods.control}
                  defaultValue={false}
                  render={({ field }) => (
                    <Switch
                      id="isRecurring"
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  )}
                />
              </div>
            </div>
          </div>

          <Field>
            <div className="flex items-center justify-between">
              <Label htmlFor="desc">{t("dashboard.forms.expense.descriptionOptional")}</Label>
              <p
                className={cn(
                  "text-sm",
                  descValue && descValue.length === 50 ? "text-red-500" : "",
                )}
              >
                {descValue?.length}/25
              </p>
            </div>
            <Input
              id="desc"
              type="text"
              maxLength={25}
              {...register("description", {
                maxLength: {
                  value: 25,
                  message: t("dashboard.forms.expense.maxLength25"),
                },
              })}
            />
          </Field>
          <Field>
            <Label htmlFor="date">{t("dashboard.forms.expense.date")}</Label>
            <DatePicker />
          </Field>
        </FieldGroup>
        <DialogFooter className="flex flex-row items-center justify-end gap-x-3.5">
          <Button type="submit" className="w-full">
            {mutation.isPending ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <p>{t("dashboard.forms.expense.saveTransaction")}</p>
            )}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
