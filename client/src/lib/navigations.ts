import i18n from "@/locales/i18n";

interface Navigations {
  name: string;
  link: string;
}

const pages: Navigations[] = [
  {
    name: i18n.t("nav.home"),
    link: "/",
  },
  {
    name: i18n.t("nav.features"),
    link: "/features",
  },
  {
    name: i18n.t("nav.aboutUs"),
    link: "/about-us",
  },
  {
    name: i18n.t("nav.faq"),
    link: "/faq",
  },
  {
    name: i18n.t("nav.releaseNotes"),
    link: "/release-notes",
  },
];

const navigations: Navigations[] = [
  {
    name: i18n.t("nav.logIn"),
    link: "/auth/signin",
  },
  {
    name: i18n.t("nav.signUp"),
    link: "/auth/signup",
  },
];

interface MobileAuthNav extends Navigations {
  className: string;
}

const mobileAuthNavLinks: MobileAuthNav[] = [
  {
    name: i18n.t("nav.logIn"),
    link: "/auth/signin",
    className:
      "bg-white shadow-2xl text-primary px-4 py-3 rounded-2xl mt-auto text-center font-semibold border-[1px] border-gray-200",
  },
  {
    name: i18n.t("nav.signUp"),
    link: "/auth/signup",
    className: "bg-primary text-white px-4 py-3 rounded-2xl mt-auto text-center font-semibold",
  },
];

export { mobileAuthNavLinks, navigations, pages };
