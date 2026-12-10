# 3. Authentication for browser clients (the office app)

- **Status:** accepted
- **Date:** 2026-12-07
- **Issue:** #89 (epic #88, office app for project leads)

## Context

The office app (`apps/office`) is a React + Vite single-page app: static files in the browser, with no server of its own. It calls the GraphQL API directly from the browser. Before any login code is written, we have to decide how it proves who the user is.

**How it works today.** The API accepts only `Authorization: Bearer <token>`, where the token is the login JWT (valid for `JWT_EXPIRES_IN_HOURS`, 8 h) or, on `/mcp` only, a personal access token ([ADR 0002](0002-mcp-transport-and-auth.md)). CORS allows the origins in `CORS_ORIGINS`, without credentials. The web app (`apps/web`) never lets the browser hold the token. Its Next.js server keeps the token in an httpOnly cookie (`SameSite=Lax`) and turns it into the Bearer header when it calls the API ([`docs/flows.md`](../flows.md#login-and-auth)). A script injected into a page (XSS) therefore has nothing to steal.

A SPA can't copy that pattern: there is no server of its own that could read the cookie and add the header.

What the solution has to offer:

- **The token stays out of JavaScript**, as in `apps/web`, unless there is a good reason to give that up.
- **No cross-site cookies.** Safari blocks third-party cookies by default, and Firefox partitions them, so a cookie the API sets from another site is fragile.
- **Protection against CSRF** wherever the browser sends credentials automatically.
- **`apps/web` and MCP keep working unchanged.** Personal access tokens stay limited to `/mcp`.
- **Simple to run locally and to host** next to the existing Vercel (web) and Railway (API) setup.

Some facts that shape the options:

- **A host rewrite only forwards requests.** A rewrite on Vercel (`vercel.json`) or Vite's `server.proxy` in development can send `/graphql` on the SPA's own origin on to the API. It passes cookies and `Set-Cookie` through, but it can't read a cookie and turn it into an `Authorization` header. That would need code at the edge (a Vercel function or middleware), which is a small server after all.
- **Apollo Server 5 has CSRF prevention on by default** (`csrfPrevention`). It refuses requests that a browser could send without a CORS preflight, for example a form post or a GET without a special header. Our client sends `Content-Type: application/json`, which always needs a preflight, so that check passes.
- **A JWT can't be revoked.** Logging out deletes the cookie or the token in the browser, but a copied JWT stays valid until it expires. The guard looks up the user on every request, so deactivating a user still cuts them off at once.

## Decision

**A′: the SPA talks only to its own origin, a plain rewrite forwards `/graphql` to the API, and the API keeps the session in an httpOnly cookie that it sets and reads itself.** It is the only option that meets every requirement above: the token never reaches JavaScript, the cookie is first-party (so `SameSite=Strict` works in every browser), and no edge code has to be written or deployed.

- **Separate mutations for a cookie session.** `login` stays as it is and keeps returning the JWT to server-side clients (`apps/web`, tests). The office app uses its own pair, e.g. `startSession(email, password)` and `endSession` (names final in #92). `startSession` checks the password exactly like `login`, puts the JWT in a cookie, and returns only the user and the expiry, never the token. A browser client then has no way to get the token into JavaScript, not even by mistake.
- **Cookie attributes:**
  - `HttpOnly`, so scripts can't read it.
  - `Secure` in production, so it only travels over HTTPS (off in local development, which runs on http, as in `apps/web`).
  - `SameSite=Strict`. The browser only sees one site, so the cookie never has to be sent from another one. This is stricter than `Lax` in `apps/web`, which needs the cookie on links into the app because the pages themselves are rendered with it. The SPA's pages are static files and don't need the cookie; only its API calls do.
  - `Path=/graphql`, so the cookie goes with API calls only, not with every page and asset.
  - It expires together with the JWT (`JWT_EXPIRES_IN_HOURS`).
- **Requests stay on one origin.** In development, Vite's `server.proxy` forwards `/graphql` to the API on :4000. In production the office app is its own Vercel project (root directory `apps/office`) with a rewrite of `/graphql` to the API's URL, next to the usual SPA fallback to `index.html`. The browser never makes a cross-origin call, so **CORS does not change**: the office origin is not added to `CORS_ORIGINS`, and credentials stay off. Hosting details go into `DEPLOYMENT.md` with #97.
- **Which endpoints accept the cookie: GraphQL only.** The guard keeps checking the `Authorization` header first. Only when there is no header does it look at the cookie, and only on GraphQL; `/mcp` keeps requiring the header, so a browser can't drive the MCP tools with its cookie. The cookie only ever holds a login JWT, never a personal access token, so the existing rule "personal access tokens only on `/mcp`" holds as before. After reading the token, the guard does exactly what it does today: verify it, load the active user, check `@Roles`.
- **CSRF:** `SameSite=Strict` stops other sites from sending the cookie, and Apollo's `csrfPrevention` (on by default) refuses requests that skip a CORS preflight. We keep both, and #92 adds an e2e test that a request without the preflight-forcing header is refused.
- **Logout** (`endSession`) tells the browser to delete the cookie. It does not invalidate the JWT itself: a copy would stay valid until it expires. Because the cookie is httpOnly, no script can have made that copy, and deactivating a user still cuts them off at once. A server-side session list or a token denylist is not worth it for now.
- **Cookie name** is `hullops_office_session`, not `hullops_session` like the web app's own cookie: browsers don't separate cookies by port, so with the same name the two apps would read and clear each other's session on localhost.
- **Unchanged:** `apps/web` (its server still sends the Bearer header and never forwards browser cookies to the API), personal access tokens and `/mcp`, and the `login` mutation.

## Alternatives considered

| Option | How | For | Against |
|---|---|---|---|
| **A. Same-origin proxy that adds the header** | The SPA calls `/graphql` on its own origin. An edge function reads an httpOnly cookie and calls the API with `Authorization: Bearer`. | The API stays untouched; the token stays out of JavaScript. | A plain rewrite can't do this, so it needs an edge function: a second piece of server code to deploy, test and keep in step with the API. |
| **A′. Same-origin rewrite, API cookie** | The SPA calls `/graphql` on its own origin; a plain rewrite forwards it to the API. The login mutation sets an httpOnly cookie, and the guard accepts that cookie as well as the header. | The token stays out of JavaScript. To the browser it's a first-party cookie, so `SameSite=Strict` works, including in Safari. No CORS with credentials. | The API learns about cookies, and CSRF becomes its concern. Needs a rewrite rule on the host and a dev proxy. |
| **B. API cookie across sites** | As A′, but the SPA calls the API on its own domain (e.g. Vercel → Railway). | No rewrite needed. | Needs `SameSite=None` and CORS with credentials. Safari blocks the cookie as a third-party cookie, so login fails for some users. CSRF needs its own token. |
| **C. Bearer token in memory** | The SPA keeps the JWT in a JavaScript variable and sends the header itself. | No API change; the simplest option. | Readable by any script on the page (XSS). Lost on every reload, so it needs a refresh token, and that refresh token has to be stored safely too, which brings us back to cookies. `localStorage` is worse: it survives the tab and is just as readable. |
| **Serve the SPA from Next.js** | Put the office app inside `apps/web` (or let Next.js serve its build) and reuse the existing session. | Reuses everything that exists. | It's not a standalone SPA anymore, so it defeats the epic's goals: proving that the API serves more than one client, and practising a plain React app. |

## Consequences

- The API now reads cookies on GraphQL, so CSRF is its concern too. The defence is `SameSite=Strict` plus Apollo's `csrfPrevention`. Turning `csrfPrevention` off, or loosening the cookie to `Lax` or `None`, needs a new decision.
- The guard gets a second place to find a token. The order (header first, then cookie, cookie on GraphQL only) is part of the auth rules and needs tests for each case in #92: header only, cookie only, both, cookie on `/mcp`, and an expired cookie.
- The office app depends on the rewrite. If the office app's host can't forward `/graphql` to the API, login breaks. Moving to another host means checking that it can rewrite to an external URL and passes `Set-Cookie` through.
- The API sees requests from the office app as coming from the host's servers. Nothing depends on the client IP today; rate limiting or logging by IP later would have to read `X-Forwarded-For`.
- Photos are unaffected: the office app only shows them with signed URLs in `<img>`, which needs no cookie and no bucket CORS rule. Uploading from the office app would mean adding its origin to the bucket's CORS rule.
- Logout is "forget the cookie", not "revoke the token". That's the same trade-off as in `apps/web` today; if it ever matters (e.g. "log out everywhere"), the fix is a token version on the user that the guard checks, for both apps at once.
- Any future browser client without its own server follows this ADR: own origin, rewrite, cookie session. Never a token in JavaScript or `localStorage`.
