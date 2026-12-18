import Page from "@/components/Layout/Page";
import SEO from "@/components/SEO";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/faq")({
  component: RouteComponent,
});

const faqs = [
  {
    question: "Does Zemonie keep any sensitive information from users?",
    answer:
      "No, we don't. We only save the transactions you enter, then visualize them so you can understand your spending habits. We never ask for or store bank account numbers, credit card details, phone numbers, or any government-issued IDs.",
  },
  {
    question: "Which categories are currently supported by Zemonie?",
    answer:
      "We have created common categories for both income and expense transactions (e.g., Salary, Freelance, Food, Transport, Entertainment, and more). However, we are still working on improving and adding more categories if needed.",
  },
  {
    question: "Is Zemonie free?",
    answer:
      "Yes, Zemonie is currently free and will remain free for the foreseeable future. We want you to focus on managing your money without worrying about subscription costs.",
  },
  {
    question: "Which stage is Zemonie at?",
    answer:
      "An official version of Zemonie has been released since September 2026. We are enhancing Zemonie with new updates and features frequently.",
  },
  {
    question: "What are the future plans for Zemonie?",
    answer:
      "After releasing the official version, we plan to build more features — one of them is a friends list with a leaderboard, along with personalised titles and badges based on your spending behaviours. Stay tuned!",
  },
  {
    question: "Does Zemonie share your information?",
    answer:
      "No, we do not sell or share your information with any company. Your authentication credentials are handled securely by Better-Auth, and all other information is kept safely on our servers.",
  },
  {
    question: "Do we need to verify our email?",
    answer:
      "Absolutly not, but there are serveral features that only available to verified users only. We will notify you when you need to verify your email to use these features.",
  },
  {
    question: "How are users transactions being stored?",
    answer:
      "Every transaction you enter is stored securely on our servers. All monetary amounts and transaction descriptions are encrypted at rest using AES-GCM before they are written to the database. The shared encryption key is held by Zemonie on our servers, so our systems can decrypt this data for normal features, such as calculating totals and displaying your transactions. This is encryption at rest, not end-to-end encryption. Your authentication is handled by Better-Auth, and your session data is kept safe with encrypted cookies.",
  },
  {
    question: "Can I delete my account and data?",
    answer:
      "Yes. You can request account deletion at any time. Once your account is deleted, all your personal information and transaction data will be permanently removed from our systems.",
  },
];

function RouteComponent() {
  return (
    <>
      <SEO
        title="FAQ"
        description="Frequently asked questions about Zemonie — privacy, pricing, features, and more."
        canonicalPath="/faq"
      />
      <Page className="py-12" content>
        <div className="max-w-3xl mx-auto px-5 lg:px-0">
          <div className="mb-10">
            <div className="w-16 h-1 bg-linear-to-r from-primary to-secondary rounded-full mb-4" />
            <h1 className="font-display font-bold tracking-[-0.03em] text-3xl md:text-4xl lg:text-5xl text-gray-900 dark:text-white">
              Frequently Asked Questions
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
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-base">{faq.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </Page>
    </>
  );
}
