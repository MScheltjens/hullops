import { describe, expect, it } from "vitest";
import { ApiError, type ApiErrorCode } from "./api-error.ts";
import { shouldRetry } from "./query-client.ts";

describe("shouldRetry", () => {
  it.each<ApiErrorCode>(["UNAUTHENTICATED", "FORBIDDEN", "BAD_REQUEST"])(
    "never retries %s, which gives the same answer every time",
    (code) => {
      expect(shouldRetry(0, new ApiError("no", code))).toBe(false);
    },
  );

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
