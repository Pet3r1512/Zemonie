import GoogleSVG from "../svg/GoogleSVG";
import { Button } from "../ui/button";
import { useTranslation } from "react-i18next";

export default function SignInViaGoogleBtn() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4 relative z-1">
      <p className="absolute -top-3 z-100 -right-4.5 text-white rounded-2xl font-semibold text-xs bg-blue-400 px-1.5 py-0.5 cursor-default">
        {t("auth.googleComingSoon")}
      </p>
      <Button type="button" disabled variant="outline" className="w-full">
        <GoogleSVG />
        {t("auth.loginWithGoogle")}
      </Button>
    </div>
  );
}
