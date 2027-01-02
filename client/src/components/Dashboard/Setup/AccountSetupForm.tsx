import accountSetup from "@/api/users/accountSetup";
import { Currency } from "@/api/users/createBalance";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePostHog } from "@posthog/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { SubmitHandler, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import i18n, { LANGUAGE_STORAGE_KEY } from "@/locales/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "../../ui/card";
import { Label } from "../../ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import AvatarPicker, { AvatarId } from "./AvatarPicker";

export type AccountSetupFormValues = {
  avatarId: AvatarId;
  currency: Currency;
};

const currencyLists: {
  code: string;
  name: string;
  img: string;
}[] = [
  {
    code: "AUD",
    name: "Australia Dollar - AUD",
    img: "https://raw.githubusercontent.com/stevenrskelton/flag-icon/master/png/16/country-4x3/au.png",
  },
  {
    code: "USD",
    name: "US Dollar - USD",
    img: "https://raw.githubusercontent.com/stevenrskelton/flag-icon/master/png/16/country-4x3/us.png",
  },
  {
    code: "VND",
    name: "Vietname Dong - VND",
    img: "https://raw.githubusercontent.com/stevenrskelton/flag-icon/master/png/16/country-4x3/vn.png",
  },
];

export default function AccountSetupForm({ className }: { className?: string }) {
  const queryClient = useQueryClient();
  const posthog = usePostHog();
  const { t } = useTranslation();

  const savedLanguage =
    typeof localStorage !== "undefined" ? localStorage.getItem(LANGUAGE_STORAGE_KEY) : null;
  const [language, setLanguage] = useState<string>(savedLanguage ?? i18n.language);

  useEffect(() => {
    i18n.changeLanguage(language);
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    }
  }, [language]);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<AccountSetupFormValues>({
    defaultValues: {
      currency: Currency["AUD"],
      avatarId: "fox",
    },
  });

  register("currency");
  register("avatarId", {
    required: "Please choose an avatar",
  });

  const mutation = useMutation({
    mutationKey: ["isSetupDone"],
    mutationFn: (credentials: AccountSetupFormValues) => accountSetup(credentials),

    onSuccess: async (_data, variables) => {
      posthog?.capture("account_setup_completed", {
        currency: variables.currency,
        avatar_id: variables.avatarId,
      });
      posthog?.logger.info("account setup completed", { currency: variables.currency });
      sessionStorage.setItem("isSetupDone", "true");
      await queryClient.invalidateQueries({ queryKey: ["preferences"] });
      await queryClient.invalidateQueries({ queryKey: ["userSetupStatus"] });
    },
  });

  const onSubmit: SubmitHandler<AccountSetupFormValues> = async (credentials) => {
    mutation.mutate(credentials);
  };

  return (
    <div
      data-testid="signup-form-container"
      className={cn("flex flex-col gap-6 w-full md:max-w-106.25 lg:max-w-lg", className)}
    >
      <Card className="shadow-2xl">
        <CardHeader className="text-center flex flex-col items-center gap-y-3">
          <div className="flex items-center gap-x-2.5 cursor-default">
            <img src="/logo/zemonie-icon-light.svg" alt="" className="w-auto h-8" />
            <p data-testid="brand-name" className="font-semibold text-primary text-lg">
              Zemonie
            </p>
          </div>
          <CardTitle className="text-xl lg:text-2xl text-primary-dark dark:text-primary">
            {t("setup.accountSetup")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)}>
            <div className="grid gap-6">
              <div className="grid gap-3">
                <Label htmlFor="language">{t("setup.language")}</Label>
                <Select
                  onValueChange={(value) => {
                    setLanguage(value as string);
                  }}
                  defaultValue={language}
                >
                  <SelectTrigger id="language" name="language" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="w-full">
                    <SelectGroup>
                      <SelectItem
                        key="en"
                        className="lg:hover:bg-gray-100 dark:lg:hover:bg-white/[0.06]"
                        value={"en"}
                      >
                        {t("setup.english")}
                      </SelectItem>
                      <SelectItem key="vi" className="lg:hover:bg-gray-200" value={"vi"}>
                        {t("setup.vietnamese")}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-3">
                <Label htmlFor="currency">{t("setup.currency")}</Label>
                <Select
                  onValueChange={(value) => {
                    setValue("currency", value as Currency, {
                      shouldDirty: true,
                      shouldTouch: true,
                      shouldValidate: true,
                    });
                  }}
                  defaultValue="AUD"
                >
                  <SelectTrigger id="currency" name="currency" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="w-full">
                    <SelectGroup>
                      {currencyLists.map((currency) => {
                        return (
                          <SelectItem
                            key={currency.code}
                            className="lg:hover:bg-gray-100 dark:lg:hover:bg-white/[0.06]"
                            value={currency.code}
                          >
                            <div className="flex gap-x-2">
                              <img
                                src={currency.img}
                                alt={currency.name}
                                className="rounded-full object-contain"
                              />
                              <p>{currency.name}</p>
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              {/* <div className="grid gap-3">
                <Label htmlFor="currency">Theme</Label>
                <Select
                  onValueChange={() => {
                    // setValue("categoryId", +value);
                  }}
                  defaultValue="light"
                >
                  <SelectTrigger id="source" name="source" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="w-full">
                    <SelectGroup>
                      <SelectItem
                        key={"light"}
                        className="lg:hover:bg-gray-100 dark:lg:hover:bg-white/[0.06]"
                        value={"light"}
                      >
                        <div className="flex items-center gap-x-2">
                          <Sun size={16} />
                          <p>Light</p>
                        </div>
                      </SelectItem>
                      <SelectItem
                        key={"dark"}
                        className="lg:hover:bg-gray-100 dark:lg:hover:bg-white/[0.06]"
                        value={"dark"}
                      >
                        <div className="flex items-center gap-x-2">
                          <Moon size={16} />
                          <p>Dark</p>
                        </div>
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div> */}
              <div className="grid gap-3">
                <Label htmlFor="avatarId">{t("setup.avatar")}</Label>
                <AvatarPicker
                  value={watch("avatarId")}
                  onChange={(avatar) => {
                    setValue("avatarId", avatar, {
                      shouldDirty: true,
                      shouldTouch: true,
                      shouldValidate: true,
                    });
                  }}
                />
                {errors.avatarId && (
                  <p className="text-sm text-red-500">{errors.avatarId.message}</p>
                )}
              </div>
              <Button
                role="submit-btn"
                disabled={mutation.isPending}
                type="submit"
                className="w-full"
              >
                {mutation.isPending ? (
                  <LoaderCircle className="animate-spin" />
                ) : (
                  <p>{t("setup.done")}</p>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
