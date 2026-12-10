import { defineConfig, devices } from "@playwright/test";
import {
  apiServer,
  baseConfig,
  e2eDatabaseUrl,
} from "@hullops/playwright-config/config";

/**
 * Browser end-to-end tests: Playwright starts the real API and web app
 * against their own seeded database (hullops_e2e) and drives a mobile
 * Chromium. What the client apps share (the database, the API server, run
 * settings) is in @hullops/playwright-config.
 *
 * Own ports (API 4100, web 3100) so the dev servers on 4000/3000 can keep
 * running, and so a test can never talk to the dev API and its data.
 */
const API_PORT = 4100;
const WEB_PORT = 3100;

export default defineConfig({
  ...baseConfig,
  testDir: "./e2e",
  use: { ...baseConfig.use, baseURL: `http://localhost:${WEB_PORT}` },

  projects: [
    // Logs in once per demo role and saves the session cookie (see
    // e2e/auth.setup.e2e.ts); the tests start logged in.
    { name: "setup", testMatch: "**/*.setup.e2e.ts" },
    {
      // The app is used mostly on phones on the yard.
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
      dependencies: ["setup"],
      testIgnore: "**/*.setup.e2e.ts",
    },
  ],

  webServer: [
    apiServer({ port: API_PORT, databaseUrl: e2eDatabaseUrl("e2e") }),
    {
      // A production build: closest to what users get, and `next dev`
      // allows one instance per project, which the dev server may hold.
      command: `pnpm build && pnpm start --port ${WEB_PORT}`,
      url: `http://localhost:${WEB_PORT}/login`,
      env: { API_URL: `http://localhost:${API_PORT}/graphql` },
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
});
