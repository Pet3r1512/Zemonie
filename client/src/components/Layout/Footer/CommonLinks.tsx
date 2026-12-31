import { useTranslation } from "react-i18next";

type CommonLinkItem = {
  name: string;
  href: string;
  key: string;
};

type CommonLinks = {
  title: string;
  key: string;
  items: CommonLinkItem[];
};

const links: CommonLinks[] = [
  {
    title: "Product",
    key: "product",
    items: [
      { name: "Features", href: "/features", key: "features" },
      { name: "Release Notes", href: "/release-notes", key: "releaseNotes" },
      { name: "FAQ", href: "/faq", key: "faq" },
    ],
  },
  {
    title: "Company",
    key: "company",
    items: [{ name: "About Us", href: "/about-us", key: "aboutUs" }],
  },
  {
    title: "Legal",
    key: "legal",
    items: [
      { name: "Terms of Service", href: "/terms", key: "termsOfService" },
      { name: "Privacy Policy", href: "/privacy", key: "privacyPolicy" },
      { name: "Cookie Policy", href: "/cookie-policy", key: "cookiePolicy" },
    ],
  },
];

export default function CommonLinks() {
  const { t } = useTranslation();
  return (
    <section
      data-testid="common-links"
      className="flex-1 flex flex-col md:flex-row md:justify-end md:gap-x-18 lg:gap-x-48 gap-y-10"
    >
      {links.map((link) => {
        return (
          <div key={link.key} className="flex flex-col gap-y-4">
            <p className="font-bold text-lg cursor-default pointer-events-none text-white">
              {t(`footer.${link.key}`)}
            </p>
            <div className="flex flex-col gap-y-2">
              {link.items.map((item) => {
                return (
                  <a
                    key={item.key}
                    href={item.href}
                    className="transition-all duration-150 ease-linear text-white/90 hover:text-[#ff9a3d] dark:text-gray-300 dark:hover:text-[#ff9a3d]"
                  >
                    {t(`footer.${item.key}`)}
                  </a>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}
