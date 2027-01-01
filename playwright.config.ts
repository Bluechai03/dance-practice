import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;

// Runs against a production build. `pnpm test:e2e` makes the build first.
export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 15_000,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    // A dancer who has been here before. Only e2e/guide.spec.ts tests the very first visit.
    storageState: {
      cookies: [],
      origins: [{ origin: `http://localhost:${PORT}`, localStorage: [{ name: "guide-seen", value: "yes" }] }],
    },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  // Chromium at iPhone size. It can't stand in for Safari's video and sound, so those are also tried
  // on a real iPhone.
  projects: [{ name: "phone", use: { ...devices["iPhone 14"], browserName: "chromium" } }],
  webServer: {
    command: "pnpm start",
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
