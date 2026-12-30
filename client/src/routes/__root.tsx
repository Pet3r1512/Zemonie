import * as Sentry from "@sentry/react";
import CookieConsent from "@/components/Banner/CookieConsent";
import { Release } from "@/components/Banner/Release";
import SEO, { SITE_URL } from "@/components/SEO";
import { ErrorPage } from "@/components/ui/ErrorPage";
import { warmupDb } from "@/lib/ping";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import { PostHogProvider } from "@posthog/react";
import posthog from "posthog-js";

// Read the project token without a fallback value. When it is missing, render the app
// without PostHogProvider rather than initializing the SDK with a placeholder key.
const posthogToken = import.meta.env.VITE_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();

if (!posthogToken && import.meta.env.DEV) {
  console.error(
    "VITE_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
  );
}

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Zemonie",
  url: SITE_URL,
  description:
    "Zemonie is the all-in-one money management tool for Gen Z. Track income, label expenses, and visualise your financial data.",
  potentialAction: {
    "@type": "SearchAction",
    target: {
      "@type": "EntryPoint",
      urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
    },
    "query-input": "required name=search_term_string",
  },
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Zemonie",
  url: SITE_URL,
  logo: `${SITE_URL}/logo/zemonie_logo.webp`,
  description: "Personal finance management tool for Gen Z. Free, privacy-first, and easy to use.",
};

export const Route = createRootRoute({
  beforeLoad: () => {
    warmupDb();
  },
  component: () => {
    const app = (
      <Sentry.ErrorBoundary
        // Render errors are caught here before they reach window.onerror, so forward them to PostHog.
        onError={(error) => {
          if (posthogToken) posthog.captureException(error);
        }}
        fallback={({ error, resetError }) => (
          <ErrorPage error={error instanceof Error ? error : null} reset={resetError} />
        )}
      >
        <SEO
          title="Finance Assistant for Gen Z"
          canonicalPath="/"
          jsonLd={[websiteSchema, organizationSchema] as unknown as Record<string, unknown>}
        />
        <Release />
        <CookieConsent />
        <Outlet />
      </Sentry.ErrorBoundary>
    );

    return posthogToken ? (
      <PostHogProvider
        apiKey={posthogToken}
        options={{
          api_host: import.meta.env.VITE_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
          defaults: "2026-08-30",
          capture_exceptions: true,
          // Only records sent through posthog.logger are exported; console output is not captured.
          logs: {
            serviceName: "zemonie-client",
            environment: import.meta.env.MODE,
          },
          debug: import.meta.env.DEV,
        }}
      >
        {app}
      </PostHogProvider>
    ) : (
      app
    );
  },
});
