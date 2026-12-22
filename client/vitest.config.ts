import path from "path";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { configDefaults, coverageConfigDefaults, defineConfig } from "vitest/config";

const storybookUrl = process.env.STORYBOOK_URL;

const storybookPlugin = storybookUrl
  ? storybookTest({ storybookUrl })
  : storybookTest({ storybookScript: "pnpm storybook --no-open" });

const browserTest = (name: string) => ({
  extends: "./vite.config.ts",
  plugins: [storybookPlugin],
  test: {
    name: `storybook-${name}`,
    browser: {
      enabled: true,
      headless: true,
      instances: [{ browser: name }],
      provider: playwright(),
    },
    setupFiles: ["./.storybook/vitest.setup.ts"],
  },
});

export default defineConfig({
  test: {
    name: "jsdom",
    globals: true,
    environment: "jsdom",
    setupFiles: ["./setupTests.ts"],
    exclude: ["e2e/**", ...configDefaults.exclude],
    projects: [
      { extends: true, test: { name: "jsdom" } },
      browserTest("chromium"),
      browserTest("firefox"),
      browserTest("webkit"),
    ],
    coverage: {
      provider: "istanbul",
      reporter: ["text", "lcov"],
      exclude: [
        "src/stories/**",
        "src/api/**",
        "src/components/svg/**",
        "src/routes/**",
        "src/types/**",
        "src/store/**",
        "**/*.stories.tsx",
        "**/*.stories.ts",
        "**/*.test.ts",
        "**/*.test.tsx",
        "**/routeTree.gen.ts",
        "**/__vitest_test__/**",
        "**/*.config.{js,ts}",
        "storybook-static/**",
        "src/lib/**",
        "src/components/ui/**",
        "src/app.tsx",
        "src/main.tsx",
        "playwright-report/*",
        ...coverageConfigDefaults.exclude,
      ],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
