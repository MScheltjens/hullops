# Deployment

HullOps is two services and a database:

| Part | What | Suggested host |
|---|---|---|
| Web (`apps/web`) | Next.js | Vercel (set the project's root directory to `apps/web`) |
| API (`apps/api`) | NestJS in a container (`apps/api/Dockerfile`) | Railway or Fly.io |
| Database | PostgreSQL 16 | The host's managed Postgres, or Neon |
| Photo storage | S3-compatible bucket | Cloudflare R2 ([why](docs/adr/0001-object-storage.md)) |

The web app talks to the API **from its server** (Server Components and
Server Actions), never from the browser. So the API must be reachable from the
web host, but CORS doesn't come into play.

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
| `CORS_ORIGINS` | the web app's URL; only needed if a browser ever calls the API directly (a future native or client-side app) |
| `S3_ENDPOINT` | the R2 endpoint from step 2 |
| `S3_BUCKET` | the bucket name, e.g. `hullops-photos` |
| `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` | the R2 API token from step 2 |
| `S3_REGION` | optional; defaults to `auto`, which is what R2 expects |
| `ADMIN_EMAIL` and `ADMIN_PASSWORD` | the first administrator, e.g. `admin@hullops.example` and a password of at least 8 characters you choose. Set both or neither. |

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

## 5. Install on a phone (PWA)

Open the web app's HTTPS URL on a phone and use "Add to Home Screen" (iOS
Safari: Share → Add to Home Screen; Android Chrome: the install prompt or the
menu). This needs HTTPS, so it can't be tried on `http://localhost` from a
phone.

## Not covered yet

- **The Docker image is untested.** The steps in the Dockerfile (install,
  generate, build, migrate on an empty database, start in production mode,
  health check) were run outside Docker; building the image itself was not.
- **No CI/CD.** Deploys are triggered by the host (a push to `main`); CI only
  checks the code.
- **Sessions last 8 hours** (`JWT_EXPIRES_IN_HOURS`), with no refresh token.
