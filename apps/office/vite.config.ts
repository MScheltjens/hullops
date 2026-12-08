import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { reactTestConfig } from "@hullops/vitest-config/react";
import { defineConfig, mergeConfig } from "vitest/config";

// Where the dev server forwards API calls. Read by Node (this config file),
// never by the browser, which is why it has no VITE_ prefix: only VITE_
// variables end up in the bundle. The Playwright run (#97) points it at the
// test API.
const apiTarget = process.env.API_PROXY_TARGET ?? "http://localhost:4000";

// https://vite.dev/config/
export default mergeConfig(
  reactTestConfig,
  defineConfig({
    plugins: [react(), tailwindcss()],
    resolve: {
      // Same alias as apps/web; also declared in tsconfig.app.json for tsc.
      alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
    },
    server: {
      port: 5173,
      strictPort: true,
      // ADR 0003: the browser only talks to its own origin. In development the
      // Vite server forwards /graphql to the API; in production a rewrite on
      // the host does the same (#97). So no CORS, and the session cookie stays
      // first-party.
      proxy: {
        "/graphql": { target: apiTarget, changeOrigin: true },
      },
    },
    // jsdom, Testing Library and the test file pattern come from
    // @hullops/vitest-config; this app adds starting MSW.
    test: {
      setupFiles: ["./src/test/setup.ts"],
    },
  }),
);
