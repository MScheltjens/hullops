import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseEnv } from "node:util";
import type { PlaywrightTestConfig } from "@playwright/test";

/**
 * What the browser tests of every client app share: their own seeded
 * database, the API as a web server on that database, and the settings for
 * runs, retries and traces. Each app adds its own web server, browser and
 * tests (apps/web/playwright.config.ts, apps/office/playwright.config.ts).
 */

/**
 * The monorepo's root: the nearest folder up from the working directory
 * (the app's, when Playwright runs) with pnpm-workspace.yaml. Found this
 * way rather than relative to this file, because Playwright may load a
 * config as CommonJS, where `import.meta` doesn't exist.
 */
function repoRoot(): string {
  let dir = process.cwd();
  while (!existsSync(join(dir, "pnpm-workspace.yaml"))) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error("Not inside the HullOps monorepo");
    dir = parent;
  }
  return dir;
}

/** The API's local settings (apps/api/.env), when the environment has none. */
function readApiEnv(): Record<string, string | undefined> {
  try {
    return parseEnv(readFileSync(join(repoRoot(), "apps/api/.env"), "utf8"));
  } catch {
    return {};
  }
}

/**
 * A database of the app's own for its browser tests: the dev database's
 * name plus a suffix (hullops → hullops_e2e for web, hullops_office_e2e for
 * office). Each app has its own, so both suites can run at the same time,
 * and neither touches the dev data. Not `_test`, which the API's e2e tests
 * empty between suites. The base URL comes from DATABASE_URL (CI) or
 * apps/api/.env (locally).
 */
export function e2eDatabaseUrl(suffix: string): string {
  const base = process.env.DATABASE_URL ?? readApiEnv().DATABASE_URL;
  if (!base) throw new Error("DATABASE_URL is not set (see apps/api/.env)");
  const url = new URL(base);
  const name = url.pathname.slice(1).replace(/_(test|e2e|\w+_e2e)$/, "");
  url.pathname = `/${name}_${suffix}`;
  return url.toString();
}

type WebServer = NonNullable<
  Exclude<PlaywrightTestConfig["webServer"], unknown[]>
>;

/**
 * The real API, on a fresh copy of the seed: `prepare:browser-db` creates
 * the database if needed, migrates it and resets it to the demo data, then
 * the API starts on it. Its own port, so a dev API on 4000 can keep running
 * and a test never talks to it.
 */
export function apiServer({
  port,
  databaseUrl,
}: {
  port: number;
  databaseUrl: string;
}): WebServer {
  return {
    command: "pnpm --filter api prepare:browser-db && pnpm --filter api start",
    url: `http://localhost:${port}/health`,
    env: { DATABASE_URL: databaseUrl, PORT: String(port) },
    reuseExistingServer: false,
    timeout: 180_000,
  };
}

/** Settings every app's browser tests run with. */
export const baseConfig = {
  // *.e2e.ts, not *.spec.ts or *.test.ts: Vitest picks those up as unit tests.
  testMatch: "**/*.e2e.ts",
  // The tests share one seeded database; one at a time until a test needs
  // its own data.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    locale: "en-US",
    // A trace (DOM snapshots, network, console) of every failed test, locally
    // too: "on-first-retry" would only record one on a retry, and locally
    // there are none. The HTML report links them; CI uploads it. Open one with
    // `pnpm exec playwright show-trace`.
    trace: "retain-on-failure",
  },
} satisfies PlaywrightTestConfig;
