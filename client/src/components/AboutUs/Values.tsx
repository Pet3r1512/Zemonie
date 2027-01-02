import { Globe, Heart, Lightbulb, Shield } from "lucide-react";
import { useTranslation } from "react-i18next";

const values = [
  {
    icon: Heart,
    titleKey: "aboutUsValues.peopleFirst",
    descKey: "aboutUsValues.peopleFirstDesc",
  },
  {
    icon: Shield,
    titleKey: "aboutUsValues.trustByDesign",
    descKey: "aboutUsValues.trustByDesignDesc",
  },
  {
    icon: Lightbulb,
    titleKey: "aboutUsValues.clarityOverComplexity",
    descKey: "aboutUsValues.clarityOverComplexityDesc",
  },
  {
    icon: Globe,
    titleKey: "aboutUsValues.builtForEveryone",
    descKey: "aboutUsValues.builtForEveryoneDesc",
  },
];

export default function Values() {
  const { t } = useTranslation();
  return (
    <section className="py-20 px-4 bg-gray-50 dark:bg-transparent">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="font-display font-bold tracking-[-0.03em] text-4xl text-gray-900 dark:text-white mb-4">
            {t("aboutUsValues.title")}
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-300">{t("aboutUsValues.subtitle")}</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {values.map((value, index) => {
            const Icon = value.icon;
            return (
              <div
                key={index}
                className="p-8 rounded-[14px] bg-white border border-gray-200 shadow-sm hover:border-[#ff7900]/40 transition-colors duration-200 dark:bg-dark-card dark:border-white/12 dark:hover:border-[#ff7900]/25"
              >
                <div className="w-12 h-12 rounded-xl bg-[#ff7900]/10 flex items-center justify-center mb-5 dark:bg-[#ff7900]/12">
                  <Icon size={24} className="text-primary dark:text-[#ff9a3d]" />
                </div>
                <h3 className="font-display text-xl font-bold text-gray-900 dark:text-white mb-3">
                  {t(value.titleKey)}
                </h3>
                <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                  {t(value.descKey)}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
