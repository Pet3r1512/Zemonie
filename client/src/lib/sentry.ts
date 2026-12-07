import * as Sentry from "@sentry/react";
import type { AnyRouter } from "@tanstack/react-router";

function parseTracesSampleRate(value: string | undefined, fallback: number): number {
  if (!value) return fallback;

  const rate = Number(value);
  if (!Number.isFinite(rate)) return fallback;

  return Math.min(Math.max(rate, 0), 1);
}

export function initSentry(router: AnyRouter): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;

  Sentry.init({
    dsn,
    environment: import.meta.env.VITE_SENTRY_ENVIRONMENT ?? import.meta.env.MODE,
    tracesSampleRate: parseTracesSampleRate(
      import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE,
      import.meta.env.DEV ? 1 : 0.1,
    ),
    dataCollection: {
      userInfo: false,
    },
    replaysSessionSampleRate: import.meta.env.DEV ? 1 : 0.1,
    replaysOnErrorSampleRate: 1,
    integrations: [
      Sentry.tanstackRouterBrowserTracingIntegration(router),
      Sentry.replayIntegration({
        maskAllText: true,
        maskAllInputs: true,
        blockAllMedia: true,
      }),
    ],
  });
  Sentry.metrics.count("button_click", 1);
  Sentry.metrics.gauge("page_load_time", 150);
  Sentry.metrics.distribution("response_time", 200);
}
