import VersionTag from "@/components/Banner/VersionTag";
import Logo from "../Logo";
import CommonLinks from "./CommonLinks";
import { useTranslation } from "react-i18next";

export default function FooterTop() {
  const { t } = useTranslation();
  return (
    <div
      data-testid="footertop-container"
      className="flex flex-col md:flex-row w-full md:gap-x-4 lg:gap-x-24 gap-y-12"
    >
      <div className="flex flex-col gap-y-5 md:w-1/3 lg:w-1/4">
        <Logo />
        <p className="text-white/90 dark:text-gray-300">{t("footer.tagline")}</p>
        <VersionTag />
      </div>
      <CommonLinks />
    </div>
  );
}
