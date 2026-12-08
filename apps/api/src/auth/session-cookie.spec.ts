import {
  readSessionCookie,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "./session-cookie";

describe("sessionCookieOptions", () => {
  it("is httpOnly, SameSite=Strict and for /graphql only", () => {
    expect(sessionCookieOptions(false)).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: "strict",
      path: "/graphql",
    });
  });

  it("is Secure in production only", () => {
    expect(sessionCookieOptions(true).secure).toBe(true);
    expect(sessionCookieOptions(false).secure).toBe(false);
  });
});

describe("readSessionCookie", () => {
  it("finds the session among other cookies", () => {
    expect(
      readSessionCookie(`theme=dark; ${SESSION_COOKIE}=eyJabc.def; lang=de`),
    ).toBe("eyJabc.def");
  });

  it("decodes an encoded value", () => {
    expect(readSessionCookie(`${SESSION_COOKIE}=a%2Bb`)).toBe("a+b");
  });

  it("returns null without a header, without the cookie or with an empty one", () => {
    expect(readSessionCookie(undefined)).toBeNull();
    expect(readSessionCookie("theme=dark")).toBeNull();
    expect(readSessionCookie(`${SESSION_COOKIE}=`)).toBeNull();
  });

  it("does not match a cookie whose name only starts the same", () => {
    expect(readSessionCookie(`${SESSION_COOKIE}_old=stale`)).toBeNull();
  });

  it('splits on the first "=" only, so a value may contain "="', () => {
    expect(readSessionCookie(`${SESSION_COOKIE}=a=b`)).toBe("a=b");
  });

  it("takes the first one when the cookie is sent twice", () => {
    // Browsers list the cookie with the longer path first, so the first one
    // is the most specific match.
    expect(
      readSessionCookie(`${SESSION_COOKIE}=first; ${SESSION_COOKIE}=second`),
    ).toBe("first");
  });

  it("returns null for a malformed value instead of throwing", () => {
    expect(readSessionCookie(`${SESSION_COOKIE}=%`)).toBeNull();
  });
});
