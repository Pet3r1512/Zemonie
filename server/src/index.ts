// oxlint-disable oxc/no-async-endpoint-handlers
import * as Sentry from "@sentry/cloudflare";
import { Hono, type MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { trpcServer } from "@hono/trpc-server";
import { appRouter } from "./server/_index";
import type { ScheduledEvent, ExecutionContext } from "@cloudflare/workers-types";
import { setBrevoApiKey } from "./lib/brevo";
import type { LoginLimitStore } from "./lib/login-lockout";
import prisma, { setPrismaConnectionString } from "./lib/prisma";
import { auth, setLoginLimitStore } from "./lib/auth";
import { processRecurringBudgets } from "./lib/processRecurringBudgets";
import { createContext } from "./server/context";
import { processRecurringTransactions } from "./lib/processRecurringTransactions";

type AppEnv = {
  Variables: {
    user: typeof auth.$Infer.Session.user | null;
    session: typeof auth.$Infer.Session.session | null;
  };
};

function parseTracesSampleRate(value: string | undefined): number {
  if (!value) return 0.1;

  const rate = Number(value);
  if (!Number.isFinite(rate)) return 0.1;

  return Math.min(Math.max(rate, 0), 1);
}

function getSentryOptions(env: Record<string, string | undefined>) {
  if (!env.SENTRY_DSN) return undefined;

  return {
    dsn: env.SENTRY_DSN,
    environment: env.SENTRY_ENVIRONMENT ?? env.NODE_ENV ?? "production",
    release: env.SENTRY_RELEASE,
    tracesSampleRate: parseTracesSampleRate(env.SENTRY_TRACES_SAMPLE_RATE),
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    },
    integrations: [
      Sentry.cronTriggersIntegration({
        monitorSlug: (cron) => {
          if (cron === "0 0 * * *") return "daily-recurring-processing";
          if (cron === "*/15 * * * *") return "database-warmup";
          return undefined;
        },
      }),
    ],
  } satisfies Sentry.CloudflareOptions;
}

const app = new Hono<AppEnv>();

const isDev = process.env.NODE_ENV === "development";

app.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return "";
      if (isDev) return origin;
      const allowed = [
        "https://www.zemonie.site",
        "https://zemonie.site",
        "https://staging.www.zemonie.site",
        "https://staging.zemonie.site",
        "http://localhost:5173",
      ];
      return allowed.includes(origin) ? origin : "";
    },
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "Cookie", "x-captcha-response"],
    exposeHeaders: ["Content-Length", "X-Retry-After", "Retry-After"],
    maxAge: 600,
  }),
);

const authMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  try {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) {
      c.set("user", null);
      c.set("session", null);
      await next();
      return;
    }
    c.set("user", session.user);
    c.set("session", session.session);
    await next();
  } catch (err) {
    console.error("authMiddleware error:", err);
    c.set("user", null);
    c.set("session", null);
    await next();
  }
};

app.get("/", (c) => {
  return c.json({
    message: "Hono server is running",
    docs: new URL("/api/auth/reference", c.req.url).href,
  });
});

app.use(
  "/api/trpc/*",
  trpcServer({
    endpoint: "/api/trpc",
    router: appRouter,
    createContext,
    // tRPC turns procedure errors into responses, so they never reach app.onError.
    onError: ({ error }) => {
      if (error.code === "INTERNAL_SERVER_ERROR") {
        Sentry.captureException(error.cause ?? error);
      }
    },
  }),
);

app.on(["POST", "GET"], "/api/auth/**", async (c) => {
  const response = await auth.handler(c.req.raw);
  return c.newResponse(response.body, response);
});

app.use("/session", authMiddleware);
app.use("/api/users/me", authMiddleware);

app.get("/session", async (c) => {
  const user = c.get("user");
  const session = c.get("session");

  if (!user || !session) {
    return c.json({ message: "Invalid or expired session" }, 401);
  }

  return c.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
    },
    expiresAt: session.expiresAt,
  });
});

app.get("/api/users/me", async (c) => {
  const user = c.get("user");

  if (!user) {
    return c.json({ message: "Unauthorized" }, 401);
  }

  try {
    let preferences = await prisma.user_Preferences.findUnique({
      where: { userId: user.id },
    });

    if (!preferences) {
      preferences = await prisma.user_Preferences.create({
        data: {
          userId: user.id,
          isSetupDone: false,
        },
      });
    }

    return c.json({ isSetupDone: preferences.isSetupDone });
  } catch (err) {
    console.error(`/api/users/me error for user ${user.id}:`, err);
    return c.json({ error: "Failed to fetch user preferences" }, 500);
  }
});

app.notFound((c) => {
  return c.json(
    { error: "Not Found", message: `Route not found: ${c.req.method} ${c.req.path}` },
    404,
  );
});

app.onError((err, c) => {
  Sentry.captureException(err);
  Sentry.logger.error("Unhandled server error", {
    method: c.req.method,
    path: c.req.path,
  });
  console.error(`Unhandled error on ${c.req.method} ${c.req.path}:`, err);
  return c.json(
    { error: "Internal Server Error", message: err.message || "Something went wrong" },
    500,
  );
});

app.get("/api/ping", async (c) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return c.json({ ok: true, db: "warm" });
  } catch {
    return c.json({ ok: true, db: "cold" }, 500);
  }
});

const worker = {
  async fetch(request: Request, env: Record<string, string | undefined>, ctx: ExecutionContext) {
    if (env.DEV_DATABASE_URL) {
      setPrismaConnectionString(env.DEV_DATABASE_URL);
    } else if (env.DATABASE_URL) {
      setPrismaConnectionString(env.DATABASE_URL);
    }
    setBrevoApiKey(env.BREVO_API);
    setLoginLimitStore(env.LOGIN_LIMITS as unknown as LoginLimitStore | undefined);
    return app.fetch(request, env, ctx);
  },
  async scheduled(
    event: ScheduledEvent,
    env: Record<string, string | undefined>,
    ctx: ExecutionContext,
  ) {
    if (env.DEV_DATABASE_URL) {
      setPrismaConnectionString(env.DEV_DATABASE_URL);
    } else if (env.DATABASE_URL) {
      setPrismaConnectionString(env.DATABASE_URL);
    }

    if (event.cron === "0 0 * * *") {
      ctx.waitUntil(processRecurringBudgets());
      ctx.waitUntil(processRecurringTransactions());
    } else {
      ctx.waitUntil(prisma.$queryRaw`SELECT 1`.then(() => {}).catch(() => {}));
    }
  },
};

export default Sentry.withSentry(getSentryOptions, worker);
