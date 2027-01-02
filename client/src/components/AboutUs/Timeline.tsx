import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

const milestones = [
  {
    yearKey: "aboutUsTimeline.m1Year",
    titleKey: "aboutUsTimeline.m1Title",
    descKey: "aboutUsTimeline.m1Desc",
  },
  {
    yearKey: "aboutUsTimeline.m2Year",
    titleKey: "aboutUsTimeline.m2Title",
    descKey: "aboutUsTimeline.m2Desc",
  },
  {
    yearKey: "aboutUsTimeline.m3Year",
    titleKey: "aboutUsTimeline.m3Title",
    descKey: "aboutUsTimeline.m3Desc",
  },
  {
    yearKey: "aboutUsTimeline.m4Year",
    titleKey: "aboutUsTimeline.m4Title",
    descKey: "aboutUsTimeline.m4Desc",
  },
  {
    yearKey: "aboutUsTimeline.m5Year",
    titleKey: "aboutUsTimeline.m5Title",
    descKey: "aboutUsTimeline.m5Desc",
  },
  {
    yearKey: "aboutUsTimeline.m6Year",
    titleKey: "aboutUsTimeline.m6Title",
    descKey: "aboutUsTimeline.m6Desc",
  },
];

export default function Timeline() {
  const { t } = useTranslation();
  return (
    <section className="py-20 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="font-display font-bold tracking-[-0.03em] text-4xl text-gray-900 dark:text-white mb-4">
            {t("aboutUsTimeline.title")}
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-300">
            {t("aboutUsTimeline.subtitle")}
          </p>
        </div>
        <div className="relative">
          <div className="absolute left-8 inset-y-0 w-0.5 bg-linear-to-b from-primary to-secondary" />

          <div className="space-y-10">
            {milestones.map((milestone, index) => {
              const isLast = index === milestones.length - 1;

              return (
                <div key={index} className="relative pl-16">
                  <div className="absolute left-8 top-1/4 -translate-x-1/2 -translate-y-1/2">
                    {isLast && (
                      <span className="absolute inset-0 rounded-full bg-primary animate-ping opacity-75" />
                    )}

                    <div className="relative size-5 rounded-full bg-primary shadow-lg border-4 border-white dark:border-dark-bg" />
                  </div>

                  <div
                    data-highlighted={isLast ? "true" : undefined}
                    className={cn(
                      "rounded-[14px] border border-gray-200 bg-white shadow-sm p-6 dark:border-white/12 dark:bg-dark-card",
                      isLast && "border-[#ff7900]/40 dark:border-[#ff7900]/40",
                    )}
                  >
                    <p className="mb-1 text-sm font-semibold text-primary dark:text-[#ff9a3d]">
                      {t(milestone.yearKey)}
                    </p>

                    <h3 className="mb-2 font-display text-xl font-bold text-gray-900 dark:text-white">
                      {t(milestone.titleKey)}
                    </h3>

                    <p className="text-gray-500 dark:text-gray-400">{t(milestone.descKey)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
