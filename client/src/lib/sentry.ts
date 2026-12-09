import * as Sentry from "@sentry/react";
import type { AnyRouter } from "@tanstack/react-router";

const SENSITIVE_AUTH_PATH_PREFIX = "/auth/";
const SENSITIVE_QUERY_PARAMS = new Set(["token", "access_token", "refresh_token", "code"]);

function parseTracesSampleRate(value: string | undefined, fallback: number): number {
  if (!value) return fallback;

  const rate = Number(value);
  if (!Number.isFinite(rate)) return fallback;

  return Math.min(Math.max(rate, 0), 1);
}

function hasSensitiveQueryParam(params: URLSearchParams): boolean {
  return [...SENSITIVE_QUERY_PARAMS].some((param) => params.has(param));
}

export function isSensitiveAuthUrl(url: string): boolean {
  const parsed = new URL(url, window.location.origin);

  return (
    parsed.pathname.startsWith(SENSITIVE_AUTH_PATH_PREFIX) &&
    hasSensitiveQueryParam(parsed.searchParams)
  );
}

export function scrubSensitiveUrl(url: string): string {
  const parsed = new URL(url, window.location.origin);
  if (!hasSensitiveQueryParam(parsed.searchParams)) return url;

  for (const param of SENSITIVE_QUERY_PARAMS) {
    parsed.searchParams.delete(param);
  }

  return parsed.toString();
}

type SentryQueryString = NonNullable<Sentry.Event["request"]>["query_string"];

function scrubQueryString(query: SentryQueryString): SentryQueryString {
  if (!query) return query;

  if (typeof query === "string") {
    const params = new URLSearchParams(query);
    if (!hasSensitiveQueryParam(params)) return query;

    for (const param of SENSITIVE_QUERY_PARAMS) {
      params.delete(param);
    }
    return params.toString();
  }

  if (Array.isArray(query)) {
    if (!query.some(([key]) => SENSITIVE_QUERY_PARAMS.has(key))) return query;
    return query.filter(([key]) => !SENSITIVE_QUERY_PARAMS.has(key));
  }

  if (!Object.keys(query).some((key) => SENSITIVE_QUERY_PARAMS.has(key))) return query;

  const result = { ...query };
  for (const param of SENSITIVE_QUERY_PARAMS) {
    delete result[param];
  }
  return result;
}

function scrubSensitiveEvent<T extends Sentry.Event>(event: T): T {
  if (event.request) {
    if (event.request.url) {
      event.request.url = scrubSensitiveUrl(event.request.url);
    }
    event.request.query_string = scrubQueryString(event.request.query_string);
  }

  for (const breadcrumb of event.breadcrumbs ?? []) {
    const data = breadcrumb.data;
    if (!data) continue;

    if (typeof data.url === "string") {
      data.url = scrubSensitiveUrl(data.url);
    }
    if (typeof data.from === "string") {
      data.from = scrubSensitiveUrl(data.from);
    }
    if (typeof data.to === "string") {
      data.to = scrubSensitiveUrl(data.to);
    }
  }

  return event;
}

type Replay = NonNullable<ReturnType<typeof Sentry.getReplay>>;
type ReplayRecordingMode = NonNullable<ReturnType<Replay["getRecordingMode"]>>;

/**
 * Restarts a replay stopped for a sensitive page in the mode it was in before.
 * A replay suppressed from the first page load has no prior mode, so it is sampled
 * like a fresh session: full recording at the session rate, otherwise error-only buffering.
 */
export function resumeReplay(
  replay: Pick<Replay, "start" | "startBuffering">,
  previousMode: ReplayRecordingMode | undefined,
  sessionSampleRate: number,
  random: () => number = Math.random,
): void {
  const mode = previousMode ?? (random() < sessionSampleRate ? "session" : "buffer");

  if (mode === "session") {
    replay.start();
  } else {
    replay.startBuffering();
  }
}

export function initSentry(router: AnyRouter): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) return;

  const initialUrlIsSensitive = isSensitiveAuthUrl(window.location.href);
  const sessionReplaySampleRate = import.meta.env.DEV ? 1 : 0.1;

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
    replaysSessionSampleRate: initialUrlIsSensitive ? 0 : sessionReplaySampleRate,
    replaysOnErrorSampleRate: initialUrlIsSensitive ? 0 : 1,
    beforeSend: scrubSensitiveEvent,
    beforeSendTransaction: scrubSensitiveEvent,
    integrations: [
      Sentry.tanstackRouterBrowserTracingIntegration(router),
      Sentry.replayIntegration({
        maskAllText: true,
        maskAllInputs: true,
        blockAllMedia: true,
        networkCaptureBodies: false,
        beforeAddRecordingEvent: (event) =>
          isSensitiveAuthUrl(window.location.href) ? null : event,
      }),
    ],
  });

  let modeBeforeSensitive: ReplayRecordingMode | undefined;
  let replaySuppressedFromInitialLoad = initialUrlIsSensitive;
  let pendingReplayStart = false;
  let replayTransition = Promise.resolve();

  const stopReplayForSensitivePage = () => {
    replayTransition = replayTransition
      .then(async () => {
        const replay = Sentry.getReplay();
        if (!replay?.getReplayId()) return;

        modeBeforeSensitive = replay.getRecordingMode();
        await replay.stop({ flush: false });
      })
      .catch(() => undefined);
  };

  const startReplayAfterSensitivePage = () => {
    if (!pendingReplayStart) return;
    pendingReplayStart = false;

    replayTransition = replayTransition
      .then(() => {
        const replay = Sentry.getReplay();
        if (!replay) return;

        resumeReplay(replay, modeBeforeSensitive, sessionReplaySampleRate);
        modeBeforeSensitive = undefined;
        replaySuppressedFromInitialLoad = false;
      })
      .catch(() => undefined);
  };

  router.subscribe("onBeforeNavigate", ({ toLocation }) => {
    if (isSensitiveAuthUrl(toLocation.href)) {
      stopReplayForSensitivePage();
      return;
    }

    if (modeBeforeSensitive || replaySuppressedFromInitialLoad) {
      pendingReplayStart = true;
    }
  });

  router.subscribe("onRendered", ({ toLocation }) => {
    if (!isSensitiveAuthUrl(toLocation.href)) {
      startReplayAfterSensitivePage();
    }
  });
}
