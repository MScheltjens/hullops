import type { SeedRole } from "@hullops/playwright-config/seed-users";

/** Where the saved state of one role lives (gitignored). */
export function authFile(role: SeedRole): string {
  return `e2e/.auth/${role}.json`;
}
