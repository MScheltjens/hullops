# Deployment

HullOps is three services and a database:

| Part | What | Suggested host |
|---|---|---|
| Web (`apps/web`) | Next.js | Vercel (set the project's root directory to `apps/web`) |
| Office (`apps/office`) | Vite SPA, static files | Vercel, a second project (root directory `apps/office`) |
| API (`apps/api`) | NestJS in a container (`apps/api/Dockerfile`) | Railway or Fly.io |
| Database | PostgreSQL 16 | The host's managed Postgres, or Neon |
| Photo storage | S3-compatible bucket | Cloudflare R2 ([why](docs/adr/0001-object-storage.md)) |

The web app talks to the API **from its server** (Server Components and
Server Actions), never from the browser. The office app's browser talks only
to the office app's own domain, which forwards `/graphql` to the API
([ADR 0003](docs/adr/0003-auth-for-browser-clients.md)). So the API must be
reachable from both hosts, but CORS doesn't come into play for either.

## 1. Database

Create a PostgreSQL database and copy its connection string
(`postgresql://user:password@host:5432/dbname`).

## 2. Photo storage (Cloudflare R2)

1. In the Cloudflare dashboard: **R2 → Create bucket**, e.g. `hullops-photos`,
   with location **EU jurisdiction**. Leave public access **off**; the API
   hands out short-lived signed URLs for every upload and download.
2. **R2 → Manage API tokens → Create API token** with **Object Read & Write**,
   limited to that bucket. Copy the access key ID and the secret access key;
   the secret is shown only once.
3. The S3 endpoint is shown on the bucket's settings page. For an EU bucket it
   is `https://<account-id>.eu.r2.cloudflarestorage.com`.
4. **Bucket → Settings → CORS policy → Add CORS policy**. Browsers upload
   photos straight to the bucket and show them from there, so it must allow
   the web app's origin (replace it with yours; add a Vercel preview domain
   too if you test uploads there):

   ```json
   [
     {
       "AllowedOrigins": ["https://hullops.example.com"],
       "AllowedMethods": ["PUT", "GET"],
       "AllowedHeaders": ["content-type"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```

   Without it, photo uploads fail in the browser with a CORS error, while
   everything else works.

Don't paste the keys into chats or issues; put them straight into the API
host's variables (next step).

## 3. API

Build from the repository root (the pnpm workspace lives there):

```bash
docker build -f apps/api/Dockerfile -t hullops-api .
```

Most hosts build the image themselves from the Dockerfile path
`apps/api/Dockerfile` with the repository root as context.

**Railway:** [railway.json](railway.json) already tells it to use that
Dockerfile and to check `/health`, so "Deploy from GitHub repo" needs no
build settings. Without it Railway doesn't find a Dockerfile in the root and
falls back to its automatic builder, which fails on this monorepo
(`ERR_PNPM_OUTDATED_LOCKFILE`). Keep the service's Root Directory at the
repository root.

Environment variables:

| Variable | Value |
|---|---|
| `DATABASE_URL` | the connection string from step 1 |
| `JWT_SECRET` | at least 32 random characters: `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"` |
| `NODE_ENV` | `production` (the Dockerfile sets it; this turns off GraphiQL and introspection) |
| `PORT` | usually set by the host; defaults to 4000 |
| `TRUST_PROXY` | how many proxies sit in front of the API; see [Login limits and the visitor's address](#login-limits-and-the-visitors-address) below. Leave it unset (`0`) until you have checked the number. |
| `CORS_ORIGINS` | the web app's URL; only needed if a browser ever calls the API directly (a future native or client-side app) |
| `S3_ENDPOINT` | the R2 endpoint from step 2 |
| `S3_BUCKET` | the bucket name, e.g. `hullops-photos` |
| `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` | the R2 API token from step 2 |
| `S3_REGION` | optional; defaults to `auto`, which is what R2 expects |
| `ADMIN_EMAIL` and `ADMIN_PASSWORD` | the first administrator, e.g. `admin@hullops.example` and a password of at least 8 characters you choose. Set both or neither. |

### Login limits and the visitor's address

`login` and `startSession` are limited per address (60 attempts in 15 minutes) and per email (5 failures in 15 minutes); see [`apps/api/README.md`](apps/api/README.md#authentication). To count per **visitor**, the API has to know the visitor's address, and behind a host it sees only the host's. Express reads it from `X-Forwarded-For`, counting `TRUST_PROXY` proxies from the API's side:

- **Office app:** the browser calls Vercel, which forwards `/graphql` to the API. Vercel sets `X-Forwarded-For` to the visitor, and Railway's edge adds the address it received the request from.
- **Web app:** the Server Action calls the API from Vercel's servers, and passes the visitor's address on in `X-Forwarded-For` ([`client-ip.ts`](apps/web/src/shared/client-ip.ts)).

I expect both to reach the API as `<visitor>, <Vercel address>` with Railway adding its own hop, so `TRUST_PROXY=2` should give the visitor, but that is an assumption, not something tested against the real hosts. **Check it once after deploying**, and set the variable to what you find:

1. Leave `TRUST_PROXY` unset and fail a login five times for one email, from your own phone or laptop. The log has `Refused a login attempt: over the email limit (<address>)`.
2. If `<address>` is the same for a login from the web app and one from the office app, and from a second device, it is a proxy's address, and the count is shared by everyone. Raise `TRUST_PROXY` by one and check again.
3. Right is when the address in the log is your own (look it up on any "what is my IP" page), for both apps. Too high a number lets a visitor choose his own address, so don't go beyond what you see.

Two limits to know about: someone who calls the API's own URL directly can send a made-up `X-Forwarded-For`, so the per-address limit is a best effort and the per-email limit is what protects accounts. And with more than one API instance, each counts for itself.

On start the container applies pending migrations (`prisma migrate deploy`)
and then starts the API. Point the host's health check at `GET /health`
(200 when the database answers, 503 when not).

### The first administrator

Only administrators and HR can create users, and only an administrator can create the first of them, so a new database needs one. There
are two ways:

- **Seed it** (see below): the demo data includes `admin@hullops.example`
  with the same demo password as the other users.
- **Set it on the API** without opening the database: set `ADMIN_EMAIL` and
  `ADMIN_PASSWORD` (e.g. `admin@hullops.example` and a password of at least 8
  characters). When the API starts and no active administrator exists, it
  creates one. On later starts it does nothing, and it never changes an
  existing account. Afterwards you can remove **both** variables (the API
  refuses to start with only one of them set).

Log in, open **Users** in the menu, and add your project leads and workers.

On a public demo the seeded administrator has a public password, so anyone
can log in as it and lock the other demo users out. That is acceptable for a
demo; [the nightly reset](#nightly-demo-reset) restores the demo users. For anything real, don't
seed, and use `ADMIN_EMAIL` and `ADMIN_PASSWORD` with a password of your own.

### Demo data (optional)

For a public demo, load the sample data once. The seed script refuses to run
with `NODE_ENV=production` (which the container has), so run it from your own
machine against the database's **public** connection string (on Railway: the
Postgres service, variable `DATABASE_PUBLIC_URL`; the internal address only
works inside Railway):

```bash
cd apps/api
DATABASE_URL="<public connection string>" pnpm exec prisma db seed
```

It is safe to run again: it only replaces its own `seed-…` records and
restores the seeded users (password, role, language, active). Don't commit the
connection string, and don't paste it into chats or issues.

Every seeded user has the password `hullops-dev`, which is public in this
repository. Only seed a database that holds no real data, and never reuse
those accounts for anything else.

### Nightly demo reset

Visitors can change everything on a public demo, and the seeded dates age, so
[`.github/workflows/demo-reset.yml`](.github/workflows/demo-reset.yml) restores
it every night. It runs the seed with `SEED_RESET=true`, which **deletes every
order, staffing request, vessel and user that isn't part of the seed**, and
every personal access token, including those of the seed users (visitors share
those accounts). Only ever point it at the demo database.

It does nothing until you give it the database's public connection string as a
repository secret. This prompts for the value, so it stays out of your shell
history:

```bash
gh secret set DEMO_DATABASE_URL
```

Then try it once: `gh workflow run demo-reset.yml`. GitHub pauses scheduled
workflows after 60 days without activity in a repository; it emails you, and
one click in the Actions tab turns it back on.

## 4. Web

On Vercel: import the repository, set the root directory to `apps/web`, and leave "Include files outside the root directory in the Build Step" on (the default): the web app imports the workspace package `packages/graphql`, which Vercel installs from the repository root. Then add:

| Variable | Value |
|---|---|
| `API_URL` | the API's public GraphQL URL, e.g. `https://hullops-api.example.com/graphql` |
| `DEMO_MODE` | `true` on the public demo only: shows one-tap logins as the seeded users on the login page |

Write the full URL, starting with `https://`. A value without it (or any value that isn't an http(s) URL) fails the build with a message that names `API_URL`, so you see the mistake when deploying instead of as "server can't be reached" at login. After changing the variable, redeploy.

The session cookie is `secure` in production, so the site must be served over
HTTPS (Vercel does this).

## 5. Office

A second Vercel project from the same repository: import it again, set the root directory to `apps/office`, and leave "Include files outside the root directory in the Build Step" on (the office app imports the workspace packages). Vercel recognises Vite and builds `dist/`. There are **no environment variables**: the browser never calls the API directly, and everything in the bundle is public anyway.

[`apps/office/vercel.json`](apps/office/vercel.json) does the rest:

- **`/graphql` is rewritten to the API.** The browser sends its requests and the session cookie to the office app's own domain; Vercel forwards them to the API and passes `Set-Cookie` back. To the browser the cookie is first-party (`SameSite=Strict` works in every browser, including Safari), and the API needs no CORS rule for this app. The API's address is written in the file, not in a variable: Vercel can't read environment variables in a rewrite, and the address is public anyway. **When the API moves, change it there.**
- **Every other path serves `index.html`**, so a page like `/orders/42` loads after a refresh too; React Router takes it from there. Files that exist (`/assets/…`) are served as they are.
- **`/assets/*` is cached for a year.** Vite puts a content hash in every asset name, so a new build gets new names.

The session cookie is `secure` in production (the API sets `NODE_ENV=production`), so it needs HTTPS, which Vercel provides.

### Check it after deploying

The browser tests run against `vite preview` with a dev proxy, not against Vercel, so look at the real deployment once after the first deploy (and after changing the API's address in `vercel.json`):

1. Open the office URL and log in as a project lead. A login that fails with a network error usually means the `/graphql` rewrite points at the wrong API address.
2. In the browser's developer tools, the `hullops_office_session` cookie must be `HttpOnly`, `Secure` and `SameSite=Strict`, set for the office app's own domain, with path `/graphql`.
3. Open an order, then reload the page on `/orders/<id>` and on `/planning`: both must load (the SPA fallback to `index.html`).
4. Drag a worker on `/planning`, reload, and check that the change is still there.

### Only rebuild what changed

Both Vercel projects (web and office) build on every push to `main` by default, even when only the API changed. Each app's `vercel.json` sets an **Ignored Build Step**, [`scripts/vercel-ignore-build.sh`](scripts/vercel-ignore-build.sh): it skips the build when nothing in the app, `packages/`, `configs/`, `pnpm-lock.yaml` or `pnpm-workspace.yaml` changed since the project's last successful deployment (`VERCEL_GIT_PREVIOUS_SHA`). Without a previous deployment, or when git can't compare, it builds.

## 6. Install on a phone (PWA)

Open the web app's HTTPS URL on a phone and use "Add to Home Screen" (iOS
Safari: Share → Add to Home Screen; Android Chrome: the install prompt or the
menu). This needs HTTPS, so it can't be tried on `http://localhost` from a
phone.

## Not covered yet

- **The Docker image is built in CI, not started.** The `docker` job builds
  it on every push. Starting it needs a database and the storage settings;
  that was checked by hand (migrations applied, `/health` answers).
- **No CI/CD.** Deploys are triggered by the host (a push to `main`); CI only
  checks the code.
- **Sessions last 8 hours** (`JWT_EXPIRES_IN_HOURS`), with no refresh token.
