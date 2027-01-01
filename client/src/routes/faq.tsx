import Page from "@/components/Layout/Page";
import SEO from "@/components/SEO";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

export const Route = createFileRoute("/faq")({
  component: RouteComponent,
});

const faqs = [
  {
    qKey: "faq.q1",
    aKey: "faq.a1",
  },
  {
    qKey: "faq.q2",
    aKey: "faq.a2",
  },
  {
    qKey: "faq.q3",
    aKey: "faq.a3",
  },
  {
    qKey: "faq.q4",
    aKey: "faq.a4",
  },
  {
    qKey: "faq.q5",
    aKey: "faq.a5",
  },
  {
    qKey: "faq.q6",
    aKey: "faq.a6",
  },
  {
    qKey: "faq.q7",
    aKey: "faq.a7",
  },
  {
    qKey: "faq.q8",
    aKey: "faq.a8",
  },
  {
    qKey: "faq.q9",
    aKey: "faq.a9",
  },
];

function RouteComponent() {
  const { t } = useTranslation();
  return (
    <>
      <SEO
        title={t("faq.title")}
        description="Frequently asked questions about Zemonie — privacy, pricing, features, and more."
        canonicalPath="/faq"
      />
      <Page className="py-12" content>
        <div className="max-w-3xl mx-auto px-5 lg:px-0">
          <div className="mb-10">
            <div className="w-16 h-1 bg-linear-to-r from-primary to-secondary rounded-full mb-4" />
            <h1 className="font-display font-bold tracking-[-0.03em] text-3xl md:text-4xl lg:text-5xl text-gray-900 dark:text-white">
              {t("faq.title")}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 mt-2">
              Everything you need to know about Zemonie.
            </p>
          </div>

          <div className="rounded-[14px] border border-gray-200 bg-white shadow-xl p-6 md:p-8 lg:p-10 dark:border-white/12 dark:bg-dark-card dark:shadow-none">
            <Accordion type="single" collapsible className="w-full">
              {faqs.map((faq, index) => (
                <AccordionItem key={index} value={`item-${index}`}>
                  <AccordionTrigger className="text-base lg:text-lg font-semibold text-left text-gray-900 dark:text-white">
                    {t(faq.qKey)}
                  </AccordionTrigger>
                  <AccordionContent className="text-base">{t(faq.aKey)}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </Page>
    </>
  );
}
