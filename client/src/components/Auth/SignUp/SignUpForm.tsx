import SignUpEmail from "@/api/users/auth/SignUpEmail";
import Logo from "@/components/Layout/Logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SignUpFormType } from "@/lib/types/signupform";
import { cn } from "@/lib/utils";
import { usePostHog } from "@posthog/react";
import { useMutation } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { Controller, SubmitHandler, useForm } from "react-hook-form";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import FormErrorMessage from "../FormErrorMessage";
import SignInViaGoogleBtn from "../SignInViaGoogleBtn";
import TurnstileWidget, { TurnstileHandle } from "../Turnstile/TurnstileWidget";

export default function SignUpForm({ className }: { className?: string }) {
  const [hidePassword, setHidePassword] = useState<boolean>(true);
  const [hideConfirmPassword, setHideConfirmPassword] = useState<boolean>(true);
  const captchaTokenRef = useRef<string | null>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);

  const router = useRouter();
  const posthog = usePostHog();
  const { t } = useTranslation();

  const {
    register,
    handleSubmit,
    watch,
    control,
    formState: { errors },
  } = useForm<SignUpFormType>({
    defaultValues: { terms: false },
  });

  const mutation = useMutation({
    mutationKey: ["signup"],
    mutationFn: SignUpEmail,
    onError: (error) => {
      if ("code" in error && error.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL") {
        return toast.error(t("auth.signUp.emailExists"));
      }
      return toast.error(error.message || t("common.somethingWentWrong"));
    },
    onSuccess: (res) => {
      if (res?.user?.id) {
        posthog?.identify(res.user.id, {
          email: res.user.email,
          name: res.user.name,
        });
        posthog?.capture("user_signed_up", { method: "email" });
        posthog?.logger.info("email sign-up succeeded", { method: "email" });
      }
      toast.success(res.user.name + t("common.navigatingToDashboard"));
      return setTimeout(() => {
        router.navigate({ to: "/dashboard" });
      }, 1250);
    },
    onSettled: () => {
      captchaTokenRef.current = null;
      turnstileRef.current?.reset();
    },
  });

  const passwordRef = useRef({});
  passwordRef.current = watch("password", "");

  const handleCaptchaVerify = (token: string) => {
    captchaTokenRef.current = token;
  };

  const handleCaptchaExpire = () => {
    captchaTokenRef.current = null;
  };

  const onSubmit: SubmitHandler<SignUpFormType> = (credential) => {
    const captchaToken = captchaTokenRef.current;
    if (!captchaToken) {
      toast.error(t("common.pleaseCompleteVerification"));
      return;
    }
    mutation.mutate({ ...credential, captchaToken });
  };

  return (
    <div
      data-testid="signup-form-container"
      className={cn("flex flex-col gap-6 w-full md:max-w-106.25 lg:max-w-lg", className)}
    >
      <Card className="dark:bg-dark-card shadow-2xl">
        <CardHeader className="text-center flex flex-col items-center gap-y-3">
          <Logo />
          <CardTitle className="text-xl lg:text-2xl text-primary-dark">
            {t("common.createAccount")}
          </CardTitle>
          <CardDescription>
            {t("auth.signUp.descriptionBefore")}{" "}
            <span className="font-semibold">{t("auth.signUp.descriptionBrand")}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SignInViaGoogleBtn />
          <form role="form" noValidate onSubmit={handleSubmit(onSubmit)}>
            <div className="grid gap-6">
              <p className="bg-card text-center text-muted-foreground relative z-10 px-2 mt-8">
                {t("common.orContinueWith")}
              </p>
              <div className="grid gap-6">
                <div className="grid gap-3">
                  <Label htmlFor="email">{t("common.email")}</Label>
                  <Input
                    role="email-input"
                    type="email"
                    id="email"
                    {...register("email", {
                      required: t("auth.signUp.emailRequired"),
                      pattern: {
                        value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                        message: t("auth.signUp.invalidEmail"),
                      },
                    })}
                    placeholder="example@email.com"
                  />
                  {errors.email && errors.email.message && (
                    <FormErrorMessage message={errors.email.message} />
                  )}
                </div>
                <div className="grid gap-3">
                  <Label htmlFor="name">{t("common.name")}</Label>
                  <Input
                    role="name-input"
                    id="name"
                    type="text"
                    placeholder="Zemonie"
                    {...register("name", {
                      required: t("auth.signUp.nameRequired"),
                      minLength: {
                        value: 2,
                        message: t("auth.signUp.nameTooShort"),
                      },
                      pattern: {
                        value: /^\p{L}+(?: \p{L}+)*$/u,
                        message: t("auth.signUp.nameInvalid"),
                      },
                    })}
                  />
                  {errors.name && errors.name.message && (
                    <FormErrorMessage message={errors.name.message} />
                  )}
                </div>
                <div className="grid gap-3">
                  <Label htmlFor="password">{t("common.password")}</Label>
                  <div className="relative">
                    <Input
                      role="password"
                      id="password"
                      autoComplete="off"
                      type={hidePassword ? "password" : "text"}
                      required
                      {...register("password", {
                        required: t("auth.signUp.passwordRequired"),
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
                      data-testid="password-toggle"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2"
                      aria-label={
                        hidePassword ? t("common.showPassword") : t("common.hidePassword")
                      }
                      type="button"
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
                <div className="grid gap-3">
                  <Label htmlFor="confirmPassword">{t("common.confirmPassword")}</Label>
                  <div className="relative">
                    <Input
                      role="confirmPassword"
                      id="confirmPassword"
                      autoComplete="off"
                      type={hideConfirmPassword ? "password" : "text"}
                      required
                      {...register("confirmPassword", {
                        required: t("auth.signUp.confirmPasswordRequired"),
                        validate: (value) =>
                          value === passwordRef.current || t("auth.signUp.passwordsDoNotMatch"),
                      })}
                    />

                    <button
                      tabIndex={-1}
                      data-testid="confirm-password-toggle"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2"
                      aria-label={
                        hideConfirmPassword ? t("common.showPassword") : t("common.hidePassword")
                      }
                      type="button"
                      onClick={() => {
                        setHideConfirmPassword((prev) => !prev);
                      }}
                    >
                      {hideConfirmPassword ? <Eye /> : <EyeOff />}
                    </button>
                  </div>
                  {errors.confirmPassword && errors.confirmPassword.message && (
                    <FormErrorMessage message={errors.confirmPassword.message} />
                  )}
                </div>
                <Field
                  orientation="horizontal"
                  className="rounded-lg border border-border p-3 transition-colors has-data-[state=checked]:border-primary has-data-[state=checked]:bg-primary/5 dark:border-white/12 dark:has-data-[state=checked]:bg-primary/10"
                >
                  <Controller
                    name="terms"
                    control={control}
                    rules={{
                      required: t("common.termsRequired"),
                    }}
                    render={({ field }) => (
                      <Checkbox
                        id="terms"
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        className="mt-0.5 h-5 w-5 shrink-0 data-[state=checked]:border-green-600 data-[state=checked]:bg-green-600 data-[state=checked]:text-white dark:data-[state=checked]:border-green-500 dark:data-[state=checked]:bg-green-500 dark:data-[state=checked]:text-white"
                      />
                    )}
                  />
                  <FieldContent>
                    <FieldLabel htmlFor="terms" className="font-normal cursor-pointer">
                      {t("common.acceptTerms")} <span> </span>
                      <Link
                        className="underline font-semibold underline-offset-1 lg:hover:text-secondary transition-all duratio-150 ease-linear"
                        target="_blank"
                        to={"/terms"}
                      >
                        {t("common.terms")}
                      </Link>{" "}
                      {t("common.and")} <span> </span>
                      <Link
                        className="underline font-semibold underline-offset-1 lg:hover:text-secondary transition-all duratio-150 ease-linear"
                        target="_blank"
                        to={"/privacy"}
                      >
                        {t("common.privacyPolicies")}
                      </Link>
                    </FieldLabel>
                    <FieldDescription>{t("common.agreeTerms")}</FieldDescription>
                  </FieldContent>
                </Field>
                {errors.terms && errors.terms.message && (
                  <FormErrorMessage message={errors.terms.message} />
                )}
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
                    <p>{t("common.createNewAccount")}</p>
                  )}
                </Button>
              </div>
              <div role="signin-nav" className="text-center text-sm">
                {t("common.alreadyHaveAccount")}{" "}
                <a href="/auth/signin" className="underline underline-offset-4 font-semibold">
                  {t("common.signIn")}
                </a>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
