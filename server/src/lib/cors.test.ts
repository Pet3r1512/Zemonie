import { Hono } from "hono";
import { cors } from "hono/cors";
import { describe, expect, it } from "vitest";
import { getCorsOrigin } from "./cors";

const ENVIRONMENTS = {
  production: {
    allowed: ["https://www.zemonie.site", "https://zemonie.site"],
    rejected: [
      "https://staging.www.zemonie.site",
      "https://staging.zemonie.site",
      "http://localhost:5173",
      "http://localhost:8080",
      "https://evil.example",
    ],
  },
  staging: {
    allowed: ["https://staging.www.zemonie.site", "https://staging.zemonie.site"],
    rejected: [
      "https://www.zemonie.site",
      "https://zemonie.site",
      "http://localhost:5173",
      "http://localhost:8080",
      "https://evil.example",
    ],
  },
  development: {
    allowed: ["http://localhost:5173", "http://localhost:8080"],
    rejected: [
      "https://www.zemonie.site",
      "https://zemonie.site",
      "https://staging.www.zemonie.site",
      "https://staging.zemonie.site",
      "https://evil.example",
    ],
  },
} as const;

function createApp(nodeEnv: string | undefined) {
  const app = new Hono();
  app.use(
    "*",
    cors({
      origin: (origin) => getCorsOrigin(origin, nodeEnv),
      credentials: true,
    }),
  );
  app.get("/", (c) => c.text("ok"));
  return app;
}

describe.each(Object.entries(ENVIRONMENTS))("%s CORS", (nodeEnv, { allowed, rejected }) => {
  it.each(allowed)("allows %s with credentials", async (origin) => {
    const response = await createApp(nodeEnv).request("/", {
      headers: { Origin: origin },
    });

    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(origin);
    expect(response.headers.get("Access-Control-Allow-Credentials")).toBe("true");
  });

  it.each(rejected)("rejects %s for simple and preflight requests", async (origin) => {
    const app = createApp(nodeEnv);

    const response = await app.request("/", { headers: { Origin: origin } });
    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const preflight = await app.request("/", {
      method: "OPTIONS",
      headers: { Origin: origin, "Access-Control-Request-Method": "POST" },
    });
    expect(preflight.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});

describe("unknown CORS environment", () => {
  it.each([undefined, "", "test"])("rejects every origin when NODE_ENV is %s", async (nodeEnv) => {
    const response = await createApp(nodeEnv).request("/", {
      headers: { Origin: "https://www.zemonie.site" },
    });

    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});

describe("request bindings", () => {
  it("reads NODE_ENV from the request binding", async () => {
    const app = new Hono<{ Bindings: { NODE_ENV?: string } }>();
    app.use(
      "*",
      cors({
        origin: (origin, c) => getCorsOrigin(origin, c.env.NODE_ENV),
        credentials: true,
      }),
    );
    app.get("/", (c) => c.text("ok"));

    const stagingResponse = await app.fetch(
      new Request("http://localhost/", {
        headers: { Origin: "https://staging.zemonie.site" },
      }),
      { NODE_ENV: "staging" },
    );
    expect(stagingResponse.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://staging.zemonie.site",
    );

    const productionResponse = await app.fetch(
      new Request("http://localhost/", {
        headers: { Origin: "https://staging.zemonie.site" },
      }),
      { NODE_ENV: "production" },
    );
    expect(productionResponse.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});
