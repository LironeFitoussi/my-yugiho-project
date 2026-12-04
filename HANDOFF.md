# Handoff — continuing on your PC

Snapshot of where the project stands and what to do next. Written 2026-12-04 at the end of a
cloud Claude Code session. Conventions, rules and commands live in `AGENTS.md`; requirements
live in the Notion PRD ("Yu-Gi-Oh! Collection App – PRD ויומן החלטות").

## Where things stand

- **Branch:** `claude/zen-meitner-hir6kf` (not merged, no pull request open).
- **Phase 1 (done):** pnpm monorepo (`apps/api` NestJS, `apps/web` React + Vite,
  `packages/shared` Zod contract). Collections, Set (grid / table / binder) and Card pages.
  Other routes (`/scan`, `/openings`, `/decks`, `/valuation`) are placeholders.
- **Phase 2 (done):** Postgres schema with Prisma 7 and row-level security, Supabase Google
  sign-in, JWT verification in the API, track/untrack sets, set lot quantities, profile view
  preference. The database holds a hand-written **sample** catalog (3 sets, labelled "(sample)").
- **Checks at handoff:** format, lint, typecheck and build pass; 48 unit/integration tests and
  14 e2e tests (desktop + mobile) pass locally in the cloud container.

## Not yet verified

- **Real Google sign-in has never run end to end.** The cloud container had no network access
  to Supabase, so tests use tokens signed locally in Supabase's format. Your first sign-in on
  the PC is the real test.
- The CI workflow (`.github/workflows/ci.yml`) has not run on GitHub yet.
- Nothing has been migrated to the Supabase database yet.

## 1. Get the code

Prerequisites: Node 22+, Git, and Docker Desktop (or a local Postgres 16).

```bash
git clone https://github.com/LironeFitoussi/my-yugiho-project.git
```

```bash
cd my-yugiho-project
```

```bash
git checkout claude/zen-meitner-hir6kf
```

```bash
corepack enable
```

```bash
pnpm install
```

## 2. Local Postgres

`pnpm db:start` only works on Linux or WSL (it calls `initdb` and `runuser`). On Windows or
macOS use Docker on the same port the project defaults to (54329):

```bash
docker run -d --name ygo-postgres -p 54329:5432 -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=ygo postgres:16
```

```bash
docker exec ygo-postgres createdb -U postgres ygo_test
```

```bash
docker exec ygo-postgres createdb -U postgres ygo_e2e
```

The resulting URLs:

| Database | URL                                              |
| -------- | ------------------------------------------------ |
| Dev      | `postgresql://postgres@localhost:54329/ygo`      |
| Tests    | `postgresql://postgres@localhost:54329/ygo_test` |
| E2E      | `postgresql://postgres@localhost:54329/ygo_e2e`  |

The E2E URL is already the Playwright default, so it needs no variable.

## 3. Supabase setup (do this in the dashboards)

1. **Google Cloud Console → APIs & Services → Credentials:** create an OAuth client ID (type
   "Web application"). Add the redirect URI Supabase shows on its Google provider page
   (`https://<project-ref>.supabase.co/auth/v1/callback`).
2. **Supabase → Authentication → Sign In / Providers → Google:** enable it and paste the client
   ID and secret.
3. **Supabase → Authentication → URL Configuration:** add `http://localhost:5173/auth/callback`
   to the redirect URLs. Site URL can be `http://localhost:5173` for now.
4. **Supabase → Project Settings → API:** copy the project URL and the anon (public) key.

Recommended: run against the **local** Postgres first and use Supabase only for sign-in. Move
the data to Supabase (step 6) once everything works.

## 4. `.env`

```bash
cp .env.example .env
```

Fill it in. Never commit it (it is git-ignored).

| Variable                 | Value                                                                        |
| ------------------------ | ---------------------------------------------------------------------------- |
| `PORT`                   | API port, default `3001`                                                     |
| `WEB_ORIGIN`             | `http://localhost:5173` (CORS)                                               |
| `DATABASE_URL`           | Dev database URL from step 2                                                 |
| `DIRECT_URL`             | Same as `DATABASE_URL` locally (used for migrations)                         |
| `SUPABASE_URL`           | `https://<project-ref>.supabase.co` — the API checks tokens against its JWKS |
| `SUPABASE_JWT_SECRET`    | Leave **empty**. Only for projects still on legacy HS256 JWT signing         |
| `SEED_USER_IDS`          | Your Supabase user id after first sign-in (comma-separated for several)      |
| `TEST_DATABASE_URL`      | Tests URL from step 2 — see the note below                                   |
| `E2E_DATABASE_URL`       | Optional; defaults to the E2E URL above                                      |
| `VITE_API_URL`           | `http://localhost:3001`                                                      |
| `VITE_SUPABASE_URL`      | Same as `SUPABASE_URL`                                                       |
| `VITE_SUPABASE_ANON_KEY` | The anon key. Never put the service-role key in any `VITE_` variable         |

**Note:** Vitest and Playwright do not read `.env`. On Windows, set `TEST_DATABASE_URL` in your
shell before `pnpm test`, otherwise the tests try to run the bash script:

```powershell
$env:TEST_DATABASE_URL = "postgresql://postgres@localhost:54329/ygo_test"
```

## 5. First run

```bash
pnpm --filter @ygo/api db:deploy
```

```bash
pnpm dev
```

Open http://localhost:5173 and sign in with Google. Then copy your user id from Supabase →
Authentication → Users, put it in `.env` as `SEED_USER_IDS`, and seed sample cards for your
account (the seed reads `.env`, so this works in any shell):

```bash
pnpm --filter @ygo/api db:seed
```

Reload the app. You should see the sample sets with some owned cards. API docs are at
http://localhost:3001/docs.

If sign-in fails, check: the redirect URL in step 3, `SUPABASE_URL` matching `VITE_SUPABASE_URL`,
and the API log (a 401 means token verification failed).

## 6. Moving the data to Supabase (later)

- In Supabase → Connect, take the **transaction pooler** URL (port 6543) for `DATABASE_URL` and
  the **direct** or **session pooler** URL (port 5432) for `DIRECT_URL`. The direct host is
  IPv6-only; use the session pooler if your network has no IPv6.
- Run `pnpm --filter @ygo/api db:deploy`. The `rls` migration creates a restricted `app_user`
  role and grants it to the migrating user; the API switches to it per request.
- **Never run `prisma migrate reset` against Supabase** — it deletes all data. Prisma blocks it
  for AI agents on purpose; don't override that.

## 7. Checks

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

On a new machine, install the Playwright browser once, then run the e2e tests (needs
`pnpm build` first):

```bash
pnpm --filter @ygo/web exec playwright install chromium
```

```bash
pnpm test:e2e
```

## Next steps

1. **Phase 3: import the real catalog from YGOPRODeck** (`db.ygoprodeck.com`): cards, sets and
   printings, replacing the sample data, with `list_complete` set once a set's full list is in.
2. Then, in PRD order: prices and valuation, the pack-opening journal, decks, AI scanning, and
   the MCP server.
3. Deployment (Render static site + web service) needs your approval before anything is created.

To pick up with Claude Code on the PC, start a session in the repo and paste:

> Read AGENTS.md and HANDOFF.md, then the Notion PRD section on the catalog. Confirm local setup
> works (`pnpm test`), then plan phase 3: importing the real catalog from YGOPRODeck. Ask me
> about anything the PRD leaves open.
