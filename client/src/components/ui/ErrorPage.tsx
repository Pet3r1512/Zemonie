import Page from "@/components/Layout/Page";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

function ErrorContent({
  error,
  imageURL,
  reset,
}: {
  error?: Error | null;
  imageURL: string;
  reset?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Page className="flex items-center justify-center">
      <div className="flex flex-col items-center text-center gap-4 max-w-2xl py-20">
        <img src={imageURL} className="h-auto w-275" />
        {error && import.meta.env.DEV && (
          <pre className="text-xs text-left bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 p-3 rounded-md overflow-auto max-w-full whitespace-pre-wrap">
            {error.message}
            {error.stack ? `\n\n${error.stack}` : ""}
          </pre>
        )}
        <div className="flex gap-3 mt-4">
          <Button
            className="bg-primary text-[#1a0c00] dark:hover:bg-secondary/90 hover:bg-primary/95"
            variant="default"
            asChild
          >
            <Link to="/">{t("errors.goBackHome")}</Link>
          </Button>
          {reset && (
            <Button
              className="bg-primary text-[#1a0c00] dark:hover:bg-secondary/90 hover:bg-primary/95"
              variant="outline"
              onClick={reset}
            >
              {t("errors.tryAgain")}
            </Button>
          )}
        </div>
      </div>
    </Page>
  );
}

export function NotFoundPage() {
  return <ErrorContent imageURL="/errors/zemonie_404_error.svg" />;
}

export function ErrorPage({ error, reset }: { error?: Error | null; reset?: () => void }) {
  return <ErrorContent error={error} imageURL="/errors/zemonie_500_error.svg" reset={reset} />;
}
