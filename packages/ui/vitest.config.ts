import { reactTestConfig } from "@hullops/vitest-config/react";
import { defineConfig, mergeConfig } from "vitest/config";

export default mergeConfig(
  reactTestConfig,
  defineConfig({
    // The token check's own tests, next to the components' ones.
    test: { include: ["scripts/**/*.test.ts"] },
  }),
);
