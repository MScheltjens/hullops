import type { CookieOptions } from "express";

/**
 * The cookie session for browser clients without a server of their own (the
 * office app). Decision and alternatives: docs/adr/0003-auth-for-browser-clients.md.
 *
 * The cookie holds a login JWT, the same one `login` returns, so the guard
 * checks it exactly like a token from the Authorization header.
 */

/**
 * Not "hullops_session": the web app uses that name for its own cookie (path
 * `/`), and browsers don't separate cookies by port, so on localhost the two
 * apps would read and clear each other's session.
 */
export const SESSION_COOKIE = "hullops_office_session";

/**
 * The cookie's attributes, also used to delete it: a browser only removes a
 * cookie when name, path and domain match the ones it was set with.
 *
 * - httpOnly: scripts can't read it, so an XSS bug can't steal the session.
 * - secure in production: only sent over HTTPS. Off in development, which
 *   runs on http://localhost.
 * - sameSite strict: never sent by another site, a defence against CSRF.
 *   The office app is one site, so it never needs the cookie cross-site.
 * - path /graphql: sent with API calls only, not with every page and asset.
 */
export function sessionCookieOptions(isProduction: boolean): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    path: "/graphql",
  };
}

/**
 * Reads the session cookie from a `Cookie` request header, or null when it
 * isn't there.
 *
 * Hand-written rather than a library: it reads one cookie, and the `cookie`
 * package's current version is ESM-only, which this CommonJS app can't load
 * without extra setup. Express sets cookies by itself (`res.cookie`).
 */
export function readSessionCookie(header: string | undefined): string | null {
  if (!header) return null;
  for (const pair of header.split(";")) {
    const separator = pair.indexOf("=");
    if (separator === -1) continue;
    if (pair.slice(0, separator).trim() !== SESSION_COOKIE) continue;
    const value = pair.slice(separator + 1).trim();
    if (!value) return null;
    try {
      return decodeURIComponent(value);
    } catch {
      // A malformed value (e.g. a lone "%") is not a session.
      return null;
    }
  }
  return null;
}
