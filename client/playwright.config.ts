import { defineConfig, devices } from "@playwright/test";
import process from "node:process";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: "html",
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command:
        "pnpm --dir ../server dev --var TURNSTILE_SECRET:1x0000000000000000000000000000000AA",
      port: 8787,
      reuseExistingServer: false,
      timeout: 30000,
    },
    {
      command: "pnpm --dir . dev --host",
      port: 5173,
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        VITE_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
      },
    },
  ],
});
