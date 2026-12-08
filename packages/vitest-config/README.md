# @hullops/vitest-config

Vitest settings shared by the workspaces, so a test setup is written once.

## React components (`@hullops/vitest-config/react`)

jsdom, the `src/**/*.test.{ts,tsx}` pattern, and a setup file that adds Testing Library's DOM matchers (`toBeInTheDocument()`) and unmounts after each test. Used by `apps/office` and `packages/ui`.

```ts
// vitest.config.ts (or the `test` part of vite.config.ts)
import { reactTestConfig } from "@hullops/vitest-config/react";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  reactTestConfig,
  defineConfig({ test: { setupFiles: ["./src/test/setup.ts"] } }),
);
```

`mergeConfig` concatenates arrays: a workspace's own `setupFiles` (`apps/office` starts MSW there) and `include` patterns are added to the preset's.

For the matchers' types, add `"@hullops/vitest-config/jest-dom"` to `types` in the tsconfig that compiles the tests.

Add `"@hullops/vitest-config": "workspace:*"` and `jsdom` (`"catalog:"`) as dev dependencies; tests still import `render` and `screen` from `@testing-library/react` themselves.

## What stays in each workspace

What belongs to one app: `apps/office`'s MSW server and handlers, its `renderApp()` and session mocks. They depend on its routes, providers and session.
