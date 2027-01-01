import ChangePassword from "@/api/users/auth/UpdatePassword";
import FormErrorMessage from "@/components/Auth/FormErrorMessage";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePostHog } from "@posthog/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Eye, EyeOff, LoaderCircle, Save } from "lucide-react";
import { useState } from "react";
import { SubmitHandler, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

export interface UpdatePassswordFormType {
  currentPassword: string;
  newPassword: string;
  newPasswordConfirm: string;
}

export default function UpdatePassword() {
  const [hideCurrentPassword, setHideCurrentPassword] = useState<boolean>(true);
  const [hideNewPassword, setHideNewPassword] = useState<boolean>(true);
  const [hideNewConfirmPassword, setHideNewConfirmPassword] = useState<boolean>(true);

  const queryClient = useQueryClient();
  const posthog = usePostHog();
  const { t } = useTranslation();

  const {
    register,
    getValues,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<UpdatePassswordFormType>();

  const updatePasswordMutation = useMutation({
    mutationKey: ["updatePassword"],
    mutationFn: ChangePassword,
    onError: (error) => {
      return toast.error(error.message || t("common.somethingWentWrong"));
    },
    onSuccess: async () => {
      posthog?.capture("password_changed");
      reset();
      setHideCurrentPassword(true);
      setHideNewPassword(true);
      setHideNewConfirmPassword(true);
      await queryClient.invalidateQueries({ queryKey: ["session"] });
      toast.success(t("dashboard.settings.password.updatedSuccessfully"));
    },
  });

  const onSubmit: SubmitHandler<UpdatePassswordFormType> = (credentials) => {
    updatePasswordMutation.mutate(credentials);
  };

  return (
    <div className="px-6 md:px-10 md:max-w-xl lg:max-w-2xl">
      <form onSubmit={handleSubmit(onSubmit)}>
        <FieldGroup>
          <Field>
            <Label
              htmlFor="currentPassword"
              className="text-sm font-medium text-gray-900 dark:text-white"
            >
              {t("dashboard.settings.password.currentPassword")}{" "}
              <span className="text-red-500">*</span>
            </Label>
            <div className="relative">
              <Input
                id="currentPassword"
                type={hideCurrentPassword ? "password" : "text"}
                role="currentPasswordInput"
                className="h-10 dark:bg-white/5 dark:border-white/12 dark:placeholder:text-white/60"
                {...register("currentPassword", {
                  required: t("dashboard.settings.password.currentPasswordRequired"),
                  minLength: {
                    value: 8,
                    message: t("auth.signUp.passwordMinLength"),
                  },
                  pattern: {
                    value: /^(?=.*[A-Za-z])(?=.*\d).{8,}$/,
                    message: t("auth.signUp.passwordMinChars"),
                  },
                })}
              />
              <button
                tabIndex={-1}
                type="button"
                data-testid="currentpassword-toggle"
                aria-label={
                  hideCurrentPassword ? t("common.showPassword") : t("common.hidePassword")
                }
                className="absolute top-1/2 right-2.5 -translate-y-1/2"
                onClick={() => {
                  setHideCurrentPassword((prev) => !prev);
                }}
              >
                {hideCurrentPassword ? <Eye /> : <EyeOff />}
              </button>
            </div>
            {errors.currentPassword && errors.currentPassword?.message && (
              <FormErrorMessage message={errors.currentPassword.message} />
            )}
          </Field>
          <Field>
            <Label
              htmlFor="newPassword"
              className="text-sm font-medium text-gray-900 dark:text-white"
            >
              {t("dashboard.settings.password.newPassword")} <span className="text-red-500">*</span>
            </Label>
            <div className="relative">
              <Input
                id="newPassword"
                type={hideNewPassword ? "password" : "text"}
                role="newPasswordInput"
                className="h-10 dark:bg-white/5 dark:border-white/12 dark:placeholder:text-white/60"
                {...register("newPassword", {
                  required: t("dashboard.settings.password.newPasswordRequired"),
                  minLength: {
                    value: 8,
                    message: t("auth.signUp.passwordMinLength"),
                  },
                  pattern: {
                    value: /^(?=.*[A-Za-z])(?=.*\d).{8,}$/,
                    message: t("auth.signUp.passwordMinChars"),
                  },
                  validate: (value) =>
                    value !== getValues("currentPassword") ||
                    t("dashboard.settings.password.newPasswordDifferent"),
                })}
              />
              <button
                tabIndex={-1}
                type="button"
                data-testid="newpassword-toggle"
                aria-label={hideNewPassword ? t("common.showPassword") : t("common.hidePassword")}
                className="absolute top-1/2 right-2.5 -translate-y-1/2"
                onClick={() => {
                  setHideNewPassword((prev) => !prev);
                }}
              >
                {hideNewPassword ? <Eye /> : <EyeOff />}
              </button>
            </div>
            {errors.newPassword && errors.newPassword.message && (
              <FormErrorMessage message={errors.newPassword.message} />
            )}
          </Field>
          <Field>
            <Label
              htmlFor="newPassword"
              className="text-sm font-medium text-gray-900 dark:text-white"
            >
              {t("dashboard.settings.password.confirmNewPassword")}{" "}
              <span className="text-red-500">*</span>
            </Label>
            <div className="relative">
              <Input
                id="newPasswordConfirm"
                type={hideNewConfirmPassword ? "password" : "text"}
                role="newPasswordConfirmInput"
                className="h-10 dark:bg-white/5 dark:border-white/12 dark:placeholder:text-white/60"
                {...register("newPasswordConfirm", {
                  required: t("dashboard.settings.password.newPasswordConfirmRequired"),
                  validate: (value) =>
                    value === getValues("newPassword") || t("auth.signUp.passwordsDoNotMatch"),
                })}
              />
              <button
                tabIndex={-1}
                type="button"
                data-testid="newpassword-confirm-toggle"
                aria-label={
                  hideNewConfirmPassword ? t("common.showPassword") : t("common.hidePassword")
                }
                className="absolute top-1/2 right-2.5 -translate-y-1/2"
                onClick={() => {
                  setHideNewConfirmPassword((prev) => !prev);
                }}
              >
                {hideNewConfirmPassword ? <Eye /> : <EyeOff />}
              </button>
            </div>
            {errors.newPasswordConfirm && errors.newPasswordConfirm.message && (
              <FormErrorMessage message={errors.newPasswordConfirm.message} />
            )}
          </Field>
          <Button
            role="submit-btn"
            disabled={updatePasswordMutation.isPending}
            type="submit"
            className="w-fit ml-auto"
          >
            {updatePasswordMutation.isPending ? (
              <LoaderCircle className="animate-spin" />
            ) : (
              <Save />
            )}
            {t("dashboard.settings.password.updatePassword")}
          </Button>
        </FieldGroup>
      </form>
    </div>
  );
}
