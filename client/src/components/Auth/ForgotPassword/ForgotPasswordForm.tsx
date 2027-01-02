import RequestPasswordReset from "@/api/users/auth/RequestPasswordReset";
import Logo from "@/components/Layout/Logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ForgotPasswordFormType } from "@/lib/types/forgotpasswordform";
import { cn } from "@/lib/utils";
import { Label } from "@radix-ui/react-label";
import { usePostHog } from "@posthog/react";
import { useMutation } from "@tanstack/react-query";
import { LoaderCircle, MailCheck } from "lucide-react";
import { useRef, useState } from "react";
import { SubmitHandler, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import FormErrorMessage from "../FormErrorMessage";
import TurnstileWidget, { TurnstileHandle } from "../Turnstile/TurnstileWidget";

export default function ForgotPasswordForm({ className }: { className?: string }) {
  const [submitted, setSubmitted] = useState<boolean>(false);
  const captchaTokenRef = useRef<string | null>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);
  const posthog = usePostHog();
  const { t } = useTranslation();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormType>();

  const mutation = useMutation({
    mutationKey: ["request-password-reset"],
    mutationFn: RequestPasswordReset,
    onError: (error) => {
      toast.error(error?.message || t("auth.forgotPassword.failedToSend"));
    },
    onSuccess: () => {
      posthog?.capture("password_reset_requested");
      setSubmitted(true);
    },
    onSettled: () => {
      captchaTokenRef.current = null;
      turnstileRef.current?.reset();
    },
  });

  const handleCaptchaVerify = (token: string) => {
    captchaTokenRef.current = token;
  };

  const handleCaptchaExpire = () => {
    captchaTokenRef.current = null;
  };

  const onSubmit: SubmitHandler<ForgotPasswordFormType> = (data) => {
    const captchaToken = captchaTokenRef.current;
    if (!captchaToken) {
      toast.error(t("common.pleaseCompleteVerification"));
      return;
    }
    mutation.mutate({ ...data, captchaToken });
  };

  return (
    <div
      className={cn("flex flex-col gap-6 w-full md:max-w-106.25 lg:max-w-lg", className)}
      data-testid="forgot-password-form-container"
    >
      <Card className="dark:bg-dark-card shadow-2xl">
        <CardHeader className="text-center flex flex-col items-center gap-y-3">
          <Logo />
          <CardTitle className="text-xl lg:text-2xl text-primary-dark">
            {submitted ? t("auth.forgotPassword.checkInbox") : t("auth.forgotPassword.title")}
          </CardTitle>
          {submitted && (
            <CardDescription className="max-w-md">
              {t("auth.forgotPassword.description")}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          {submitted ? (
            <div className="flex flex-col items-center gap-4">
              <MailCheck className="size-10 text-primary" />
              <Button asChild variant="link" className="text-primary underline underline-offset-4">
                <a href="/auth/signin">{t("common.backToSignIn")}</a>
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)}>
              <div className="grid gap-6">
                <div className="grid gap-3">
                  <Label htmlFor="email">{t("common.email")}</Label>
                  <Input
                    id="email"
                    type="email"
                    role="email-input"
                    placeholder="m@example.com"
                    {...register("email", {
                      required: t("auth.signUp.emailRequired"),
                      pattern: {
                        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                        message: t("auth.signUp.invalidEmail"),
                      },
                    })}
                  />
                  {errors.email && errors.email.message && (
                    <FormErrorMessage message={errors.email.message} />
                  )}
                </div>
                <TurnstileWidget
                  ref={turnstileRef}
                  onVerify={handleCaptchaVerify}
                  onExpire={handleCaptchaExpire}
                />
                <Button
                  role="submit-btn"
                  disabled={mutation.isPending}
                  type="submit"
                  className="w-full bg-primary hover:bg-primary-dark dark:bg-primary dark:hover:bg-primary-dark transition-all duration-150 ease-linear"
                >
                  {mutation.isPending ? (
                    <LoaderCircle data-testid="spinner" className="animate-spin" />
                  ) : (
                    <p>{t("common.sendResetLink")}</p>
                  )}
                </Button>
                <div role="signin-navigation" className="text-center text-sm">
                  {t("common.rememberedPassword")}{" "}
                  <a href="/auth/signin" className="underline underline-offset-4 font-semibold">
                    {t("common.signIn")}
                  </a>
                </div>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
