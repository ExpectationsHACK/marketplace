import { defineConfig, devices } from "@playwright/test";

// Browser tests: the real web app against a real API (development mode, so
// sign-in codes are echoed on screen). Locally they reuse the dev server and
// API you already have running, in the installed Edge; CI starts both and
// uses Playwright's Chromium (see .github/workflows/ci.yml).
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";

export default defineConfig({
  testDir: "e2e",
  // Sign-in codes are rate-limited per address: keep runs sequential and predictable.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  // Locally the dev server compiles each page on first visit, which can take several seconds.
  expect: { timeout: process.env.CI ? 5_000 : 15_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, ...(process.env.CI ? {} : { channel: "msedge" }) },
    },
  ],
  webServer: {
    command: process.env.CI ? "npm run start" : "npm run dev",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
