import { QueryClient } from "@tanstack/react-query";
import { ApiError, type ErrorCode } from "./api-error";

/** How often a failed query is tried again (TanStack's default is 3). */
const MAX_RETRIES = 2;

/**
 * The errors that can go away by themselves: the network or the API was
 * down (UNKNOWN), or the API hit something unexpected
 * (INTERNAL_SERVER_ERROR, e.g. a lost database connection).
 */
const TRANSIENT: readonly ErrorCode[] = ["UNKNOWN", "INTERNAL_SERVER_ERROR"];

/**
 * Whether a failed query is worth trying again: only after a transient
 * error. The others are answers: a missing session, a forbidden action,
 * invalid input or something that doesn't exist give the same result on
 * every try, so retrying only makes the user wait longer for the error.
 */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && !TRANSIENT.includes(error.code)) {
    return false;
  }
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
