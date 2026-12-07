import { cloudflare } from "@cloudflare/vite-plugin";
import { sentryVitePlugin } from "@sentry/bundler-plugins/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const isTest = mode === "test";
  const env = loadEnv(mode, process.cwd(), "");
  const sentryAuthToken = env.SENTRY_AUTH_TOKEN || process.env.SENTRY_AUTH_TOKEN;
  const sentryPlugins =
    !isTest && sentryAuthToken
      ? [
          sentryVitePlugin({
            org: "zemonie",
            project: "zemonie-client",
            authToken: sentryAuthToken,
          }),
        ]
      : [];

  return {
    plugins: [
      tanstackRouter({
        routesDirectory: "src/routes",
      }),
      react(),
      !isTest && cloudflare(),
      ...sentryPlugins,
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      proxy: {
        "/api": "http://localhost:8787",
      },
    },
  };
});
