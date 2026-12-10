import { defineConfig, devices } from "@playwright/test";
import {
  apiServer,
  baseConfig,
  e2eDatabaseUrl,
} from "@hullops/playwright-config/config";

/**
 * Browser end-to-end tests: Playwright starts the real API on its own
 * seeded database (hullops_office_e2e) and the office app's production
 * build, and drives a desktop Chromium. What the client apps share (the
 * database, the API server, run settings) is in @hullops/playwright-config.
 *
 * Own ports (API 4200, office 4174), apart from the dev servers and from
 * apps/web's browser tests (4100, 3100), so all can run at the same time.
 */
const API_PORT = 4200;
const OFFICE_PORT = 4174;

export default defineConfig({
  ...baseConfig,
  testDir: "./e2e",
  use: { ...baseConfig.use, baseURL: `http://localhost:${OFFICE_PORT}` },

  projects: [
    // A desk app for project leads.
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
  ],

  webServer: [
    apiServer({ port: API_PORT, databaseUrl: e2eDatabaseUrl("office_e2e") }),
    {
      // The production build, served by `vite preview`. Preview forwards
      // /graphql to the API with the dev server's proxy (vite.config.ts),
      // which stands in for the rewrite on Vercel: the browser stays on one
      // origin and gets a first-party session cookie, as in production.
      command: `pnpm build && pnpm exec vite preview --port ${OFFICE_PORT} --strictPort`,
      url: `http://localhost:${OFFICE_PORT}/login`,
      env: { API_PROXY_TARGET: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
});
