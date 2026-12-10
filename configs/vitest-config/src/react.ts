import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * Vitest for React components: jsdom, and Testing Library's DOM matchers
 * and cleanup after each test (setup-react.ts). A workspace merges it with
 * its own settings:
 *
 *   export default mergeConfig(reactTestConfig, defineConfig({ … }));
 *
 * mergeConfig concatenates arrays, so a workspace's own `setupFiles` (e.g.
 * starting MSW) and `include` patterns are added to these.
 */
export const reactTestConfig = defineConfig({
  test: {
    environment: "jsdom",
    setupFiles: [fileURLToPath(new URL("./setup-react.ts", import.meta.url))],
    // Playwright files are *.e2e.ts, so Vitest skips them.
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
