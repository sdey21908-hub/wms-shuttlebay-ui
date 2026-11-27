import { defineConfig, devices } from "@playwright/test";

// The evaluator (or you) starts the UI and API first; there is deliberately no `webServer`.
// Tests share one database, so they run serially in a single worker.
export default defineConfig({
  testDir: "./tests",
  globalSetup: "./tests/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: [
    ["list"],
    ["json", { outputFile: process.env.PLAYWRIGHT_JSON_OUTPUT_FILE || "playwright-report/results.json" }],
  ],
  use: {
    baseURL: process.env.UI_BASE_URL || process.env.BASE_URL || "http://127.0.0.1:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
