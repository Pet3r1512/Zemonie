import SignInEmail from "@/api/users/auth/SignInEmail";
import Logo from "@/components/Layout/Logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SignInFormType } from "@/lib/types/signinform";
import { cn } from "@/lib/utils";
import { usePostHog } from "@posthog/react";
import { Label } from "@radix-ui/react-label";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { SubmitHandler, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import FormErrorMessage from "../FormErrorMessage";
import SignInViaGoogleBtn from "../SignInViaGoogleBtn";
import TurnstileWidget, { TurnstileHandle } from "../Turnstile/TurnstileWidget";

export default function SignInForm({ className }: { className?: string }) {
  const { t } = useTranslation();
  const [hidePassword, setHidePassword] = useState<boolean>(true);
  const captchaTokenRef = useRef<string | null>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);
  const router = useRouter();
  const posthog = usePostHog();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignInFormType>();

  const mutation = useMutation({
    mutationKey: ["signin"],
    mutationFn: SignInEmail,
    onError: (error) => {
      posthog?.logger.warn("email sign-in failed");
      toast.error(error?.message || t("auth.signIn.signInFailed"));
    },
    onSuccess: async (res) => {
      if (res?.user?.id) {
        posthog?.identify(res.user.id, {
          email: res.user.email,
          name: res.user.name,
        });
        posthog?.capture("user_signed_in", { method: "email" });
        posthog?.logger.info("email sign-in succeeded", { method: "email" });
      }
      router.navigate({ to: "/dashboard" });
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

  const onSubmit: SubmitHandler<SignInFormType> = async (credentials) => {
    const captchaToken = captchaTokenRef.current;
    if (!captchaToken) {
      toast.error(t("common.pleaseCompleteVerification"));
      return;
    }
    mutation.mutate({ ...credentials, captchaToken });
  };

  return (
    <div
      className={cn("flex flex-col gap-6 w-full md:max-w-106.25 lg:max-w-lg", className)}
      data-testid="signin-form-container"
    >
      <Card className="dark:bg-dark-card shadow-2xl">
        <CardHeader className="text-center flex flex-col items-center gap-y-3">
          <Logo />
          <CardTitle className="text-xl lg:text-2xl text-primary-dark">
            {t("auth.signIn.welcomeBack")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form role="form" onSubmit={handleSubmit(onSubmit)}>
            <div className="grid gap-6">
              <SignInViaGoogleBtn />
              <p className="bg-card text-center text-muted-foreground relative z-10 px-2">
                {t("common.orContinueWith")}
              </p>
              <div className="grid gap-6">
                <div className="grid gap-3">
                  <Label htmlFor="email">{t("common.email")}</Label>
                  <Input
                    id="email"
                    type="email"
                    role="email-input"
                    placeholder="m@example.com"
                    {...register("email", {
                      required: t("auth.signIn.emailRequired"),
                      pattern: {
                        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                        message: t("auth.signIn.invalidEmail"),
                      },
                    })}
                  />
                  {errors.email && errors.email.message && (
                    <FormErrorMessage message={errors.email.message} />
                  )}
                </div>
                <div className="grid gap-3">
                  <div className="flex items-center">
                    <Label htmlFor="password">Password</Label>
                    <a
                      href="/auth/forgot-password"
                      tabIndex={-1}
                      className="ml-auto text-sm underline-offset-4 hover:underline dark:text-gray-300"
                    >
                      {t("auth.signIn.forgotPassword")}
                    </a>
                  </div>
                  <div className="relative">
                    <Input
                      role="password-input"
                      id="password"
                      autoComplete="off"
                      type={hidePassword ? "password" : "text"}
                      {...register("password", {
                        required: t("auth.signIn.passwordRequired"),
                        minLength: {
                          value: 8,
                          message: t("auth.signIn.passwordMinLength"),
                        },
                      })}
                    />
                    <button
                      type="button"
                      data-testid="password-toggle"
                      tabIndex={-1}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2"
                      onClick={() => {
                        setHidePassword((prev) => !prev);
                      }}
                    >
                      {hidePassword ? <Eye /> : <EyeOff />}
                    </button>
                  </div>
                  {errors.password && errors.password.message && (
                    <FormErrorMessage message={errors.password.message} />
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
                    <p>{t("common.signIn")}</p>
                  )}
                </Button>
              </div>
              <div role="signup-nav" className="text-center text-sm">
                {t("common.dontHaveAccount")}{" "}
                <a href="/auth/signup" className="underline underline-offset-4 font-semibold">
                  {t("common.signUp")}
                </a>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
