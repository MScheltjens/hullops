/**
 * The seed users the browser tests log in as (apps/api/prisma/seed-data.ts).
 * All share one password. Lena (project lead) and Mehmet (worker) are seeded
 * with German as their language, so the UI is German once they're logged in.
 */
export const SEED_PASSWORD = "hullops-dev";

export const SEED_USERS = {
  projectLead: "lena.hoffmann@hullops.example",
  teamLead: "heinz.brandt@hullops.example",
  worker: "mehmet.yilmaz@hullops.example",
} as const;

export type SeedRole = keyof typeof SEED_USERS;
