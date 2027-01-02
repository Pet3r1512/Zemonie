import Starfield from "@/components/Layout/Starfield";
import { Award, Github, RefreshCw, ShieldCheck, Wallet, BarChart3Icon } from "lucide-react";
import { useTranslation } from "react-i18next";

const cards = [
  {
    icon: Github,
    labelKey: "features.card1Label",
    titleKey: "features.card1Title",
    descriptionKey: "features.card1Desc",
  },
  {
    icon: BarChart3Icon,
    labelKey: "features.card2Label",
    titleKey: "features.card2Title",
    descriptionKey: "features.card2Desc",
  },
  {
    icon: ShieldCheck,
    labelKey: "features.card3Label",
    titleKey: "features.card3Title",
    descriptionKey: "features.card3Desc",
  },
  {
    icon: Wallet,
    labelKey: "features.card4Label",
    titleKey: "features.card4Title",
    descriptionKey: "features.card4Desc",
  },
  {
    icon: RefreshCw,
    labelKey: "features.card5Label",
    titleKey: "features.card5Title",
    descriptionKey: "features.card5Desc",
  },
  {
    icon: Award,
    labelKey: "features.card6Label",
    titleKey: "features.card6Title",
    descriptionKey: "features.card6Desc",
  },
];

export default function FeatureGrid() {
  const { t } = useTranslation();
  return (
    <section
      aria-label="feature-highlights"
      className="relative overflow-hidden px-4 py-16 md:py-24 dark:bg-dark-bg"
    >
      <Starfield seed={90210} className="hidden dark:block" />
      <div className="relative z-10 mx-auto flex max-w-6xl flex-col items-center gap-12">
        <div className="flex flex-col items-center gap-4 text-center">
          <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-balance text-gray-900 dark:text-white md:text-4xl lg:text-5xl">
            {t("features.privacyForYouBefore")}
            <span className="text-primary">{t("features.privacyForYouPrivacy")}</span>, designed for{" "}
            <span className="text-primary">{t("features.privacyForYouYou")}</span>
          </h2>
          <p className="max-w-2xl text-base text-gray-600 dark:text-gray-300 lg:text-lg">
            {t("features.subheading")}
          </p>
        </div>

        <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.titleKey}
                className="group relative overflow-hidden rounded-[14px] border border-gray-200 bg-white p-6 shadow-sm transition-all duration-300 hover:border-[#ff7900]/40 hover:shadow-md dark:border-white/12 dark:bg-dark-card dark:hover:border-[#ff7900]/30 dark:hover:shadow-[0_0_40px_rgba(255,121,0,0.08)]"
              >
                <div className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,#ff7900_20%,#ffc48a_50%,#ff7900_80%,transparent)] opacity-0 group-hover:opacity-100 transition-opacity duration-300 shadow-[0_0_14px_2px_rgba(255,121,0,0.5)]" />

                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="grid size-10 place-items-center rounded-lg bg-[#ff7900]/10 dark:bg-[#ff7900]/12">
                    <Icon size={20} className="text-primary dark:text-[#ff9a3d]" />
                  </div>
                  <span className="rounded-full border border-[#ff7900]/30 bg-[#ff7900]/10 px-2.5 py-1 text-[11px] font-semibold text-primary dark:bg-[#ff7900]/12 dark:text-[#ff9a3d]">
                    {t(card.labelKey)}
                  </span>
                </div>

                <h3 className="font-display text-lg font-bold text-gray-900 dark:text-white">
                  {t(card.titleKey)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-500 dark:text-gray-400">
                  {t(card.descriptionKey)}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
