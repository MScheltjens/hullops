import { describe, expect, it } from "vitest";
import { loginPath, safeNextPath } from "./session";

describe("loginPath", () => {
  it("remembers the page, with its query string", () => {
    expect(loginPath("/orders?status=DONE")).toBe(
      "/login?next=%2Forders%3Fstatus%3DDONE",
    );
  });

  it("is plain /login from the start page or the login page itself", () => {
    expect(loginPath("/")).toBe("/login");
    expect(loginPath("/login?next=%2Forders")).toBe("/login");
  });
});

describe("safeNextPath", () => {
  it("follows a path inside the app", () => {
    expect(safeNextPath("/orders?status=DONE")).toBe("/orders?status=DONE");
  });

  it.each([
    ["no next", null],
    ["an empty one", ""],
    ["another site", "https://evil.example"],
    ["a protocol-relative URL", "//evil.example"],
    ["a backslash, which browsers read as a slash", "/\\evil.example"],
    ["a javascript: URL", "javascript:alert(1)"],
    ["the login page itself", "/login"],
  ])("goes to the start page for %s", (_, next) => {
    expect(safeNextPath(next)).toBe("/");
  });
});
