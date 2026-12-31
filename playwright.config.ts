import { defineConfig, devices } from "@playwright/test";
import { E2E_ADMIN } from "./tests/e2e/admin-login";

const PORT = Number(process.env.E2E_PORT ?? 3100);

/**
 * End-to-end smoke tests against a production build. Run `npm run build` first
 * (CI does), then `npm run test:e2e`. Set E2E_BASE_URL to test a deployed site
 * instead of starting a local server.
 */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH }
      : {},
  },
  projects: [
    { name: "desktop", testIgnore: /admin\.spec/, use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", testIgnore: /admin\.spec/, use: { ...devices["Pixel 7"] } },
    // Edits the committee and meetings, so it runs after the read-only tests.
    { name: "admin", testMatch: /admin\.spec/, dependencies: ["desktop", "mobile"], use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npx next start -p ${PORT}`,
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
        // Throwaway values for the local test server only.
        env: { ADMIN_ID: E2E_ADMIN.id, ADMIN_PASSWORD: E2E_ADMIN.password, UPLOADS_DIR: "test-results/uploads", SUPABASE_URL: "" },
      },
});
