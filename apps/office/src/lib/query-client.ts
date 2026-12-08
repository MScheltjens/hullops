import { QueryClient } from "@tanstack/react-query";
import { ApiError } from "./api-error.ts";

/** How often a failed query is tried again (TanStack's default is 3). */
const MAX_RETRIES = 2;

/**
 * Whether a failed query is worth trying again.
 *
 * Only UNKNOWN errors (network down, API restarting) can go away by
 * themselves. The others are answers: a missing session, a forbidden action
 * or invalid input give the same result on every try, so retrying only makes
 * the user wait longer for the error.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.code !== "UNKNOWN") return false;
  return failureCount < MAX_RETRIES;
}

/**
 * The app's QueryClient. A function, not a module-level instance, so each
 * test can start with an empty cache.
 *
 * Mutations keep TanStack's default of no retries: repeating a write that
 * may have reached the API could do it twice.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry },
    },
  });
}
