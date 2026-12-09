# @hullops/playwright-config

What the client apps' browser tests (Playwright) share, so `apps/web/playwright.config.ts` and `apps/office/playwright.config.ts` hold only what is their own: their web server, their browser and their tests.

| Export                                    | From           | What                                                                                                                                                                                                                     |
| ----------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `e2eDatabaseUrl(suffix)`                  | `./config`     | The app's own database for its browser tests: the dev database's name plus a suffix (`hullops_e2e`, `hullops_office_e2e`), from `DATABASE_URL` or `apps/api/.env`. Each app has its own, so both suites can run at once. |
| `apiServer({ port, databaseUrl })`        | `./config`     | The real API as a Playwright web server, on a fresh copy of the seed (`pnpm --filter api prepare:browser-db`).                                                                                                           |
| `baseConfig`                              | `./config`     | `*.e2e.ts` files, one worker, retries and `forbidOnly` in CI, an HTML report in CI, a trace of every failed test.                                                                                                        |
| `SEED_USERS`, `SEED_PASSWORD`, `SeedRole` | `./seed-users` | The seed users to log in as (project lead, team lead, worker).                                                                                                                                                           |

```ts
// apps/<app>/playwright.config.ts
export default defineConfig({
  ...baseConfig,
  testDir: "./e2e",
  use: { ...baseConfig.use, baseURL: `http://localhost:${APP_PORT}` },
  projects: [
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [
    apiServer({ port: API_PORT, databaseUrl: e2eDatabaseUrl("office_e2e") }),
    {
      command: "…the app's production build…",
      url: `http://localhost:${APP_PORT}/login`,
    },
  ],
});
```

Each app picks its own ports (web: API 4100, app 3100; office: API 4200, app 4174), apart from the dev servers, so these can keep running.

The repository root is found by looking for `pnpm-workspace.yaml` upwards from the working directory, not relative to this file: Playwright may load a config as CommonJS, where `import.meta` doesn't exist.

`@playwright/test` is a peer dependency, pinned exactly in the catalog of `pnpm-workspace.yaml`: the CI job runs in Playwright's image of that version.
