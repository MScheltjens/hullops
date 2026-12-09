import { describe, expect, it } from "vitest";
import { ApiError, type ErrorCode } from "./api-error";
import { shouldRetry } from "./query-client";

describe("shouldRetry", () => {
  it.each<ErrorCode>([
    "UNAUTHENTICATED",
    "FORBIDDEN",
    "BAD_REQUEST",
    "BAD_USER_INPUT",
    "NOT_FOUND",
    "CONFLICT",
  ])("never retries %s, which gives the same answer every time", (code) => {
    expect(shouldRetry(0, new ApiError("no", code))).toBe(false);
  });

  it("retries INTERNAL_SERVER_ERROR, which can go away by itself", () => {
    const error = new ApiError(
      "Internal server error",
      "INTERNAL_SERVER_ERROR",
    );
    expect(shouldRetry(0, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(false);
  });

  it("retries UNKNOWN errors twice", () => {
    const error = new ApiError("Failed to fetch", "UNKNOWN");
    expect(shouldRetry(0, error)).toBe(true);
    expect(shouldRetry(1, error)).toBe(true);
    expect(shouldRetry(2, error)).toBe(false);
  });

  it("retries errors that are not ApiErrors, like UNKNOWN", () => {
    expect(shouldRetry(0, new TypeError("boom"))).toBe(true);
  });
});
