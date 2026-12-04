# Yu-Gi-Oh! Collection App — Agent Guide

Multi-user app for tracking a physical Yu-Gi-Oh! collection, with a shared global catalog, private
per-user collections, set completion, a pack-opening journal, decks, valuation, AI card scanning
and an MCP server.

**The source of truth for requirements is the Notion PRD "Yu-Gi-Oh! Collection App – PRD ויומן
החלטות"** (parent page "Yu-Gi-Oh! – מרכז האוספים"). Read the relevant section before building a
feature. Items it still marks as open must be decided with the user, not assumed.

## Status

- **Phase 1 (done):** monorepo, React SPA with Collections, Set (grid, table, binder) and Card pages. Other routes are placeholders.
- **Phase 2 (done):** Postgres schema with Prisma 7, row-level security, Supabase Google sign-in, JWT verification in the API, track/untrack and lot quantity endpoints, profile preferences. The database holds a **sample** catalog from the seed.
- **Phase 3 (in progress): real catalog from YGOPRODeck** (decisions in PRD section 21). Done: schema (rarity slugs, edition on lots, sync runs), the importer (`pnpm catalog:sync`), sample data kept to tests/e2e, catalog search (`/catalog/sets`, `/catalog/printings`) and page, adding copies by edition and condition on the card page, card and set images through the API's mirror, and a Postgres job queue running the daily catalog sync and on-demand set refreshes. Phase 3 is complete.
- **Phase 4 (in progress): prices and valuation** (PRD sections 6 and 19). Done: daily printing prices with history on change, prices on card pages, and the Valuation page (`GET /me/valuation`). Done also: price history chart on the card page and the pack journal (`/openings`: purchases, openings with exact cost shares, idempotent recording that adds cards, undo). Next: decks, then AI scanning (PRD order).

## Stack

pnpm workspaces · TypeScript 6 (strict) · Zod 4

| Package           | What                                                                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared` | Zod schemas and types shared by API and web (the API contract), `computeCompletion`                                                            |
| `apps/api`        | NestJS 12 (ESM) modular monolith, REST + Swagger at `/docs`                                                                                    |
| `apps/web`        | React 19 + Vite 8 SPA, TanStack Router (file routes) / Query / Table, Tailwind CSS v4, shadcn/ui-style components on `radix-ui`, Atomic Design |

Data and auth: Postgres via Prisma 7 (`prisma-client` generator, `@prisma/adapter-pg`), Supabase
Auth with Google (web uses `@supabase/supabase-js`, API verifies tokens with `jose`).

Planned (PRD): Supabase Storage, Render (static site + web service), Postgres-backed job queue,
Anthropic API for scanning, MCP server.

## Commands

| Task                                     | Command                                                               |
| ---------------------------------------- | --------------------------------------------------------------------- |
| Install                                  | `pnpm install`                                                        |
| Local Postgres (dev, test, e2e DBs)      | `pnpm db:start` (prints the URLs for `.env`)                          |
| Apply migrations / seed sample data      | `pnpm --filter @ygo/api db:deploy` · `pnpm --filter @ygo/api db:seed` |
| New migration (dev DB only)              | `pnpm --filter @ygo/api db:migrate --name <change>`                   |
| Dev (shared watch, API :3001, web :5173) | `pnpm dev`                                                            |
| Lint / format / typecheck                | `pnpm lint` · `pnpm format` · `pnpm typecheck`                        |
| Unit + integration tests                 | `pnpm test`                                                           |
| Build                                    | `pnpm build`                                                          |
| E2E (after `pnpm build`)                 | `pnpm test:e2e`                                                       |
| OpenAPI JSON                             | `pnpm --filter @ygo/api openapi` → `apps/api/dist/openapi.json`       |
| Import catalog from YGOPRODeck           | `pnpm catalog:sync` (`--dry-run`, `--force`, `--set "<set name>"`)    |
| Record today's printing prices           | `pnpm prices:sync`                                                    |

Before declaring work done: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`, plus `pnpm test:e2e` for UI changes.

## Conventions

- **Shared contract:** request/response shapes live in `packages/shared` as Zod schemas. The API validates input with `ZodValidationPipe`; the web client validates every response in `apiGet`.
- `@ygo/shared` exposes a `@ygo/source` export condition. Web, typecheck and tests read its TypeScript source; the API runtime reads `dist`, so `pnpm dev` builds it first.
- **API modules** (`catalog`, `collection`, …) each own a controller, service and an abstract repository class used as the DI token. Swap implementations (in-memory → Prisma) behind it.
- Nest decorators need emitted metadata: the API builds with `tsc`, tests run through SWC. Do not import an injected class with `import type`. A route parameter typed with a name that is also a Zod schema must use a type-only alias (see `collection.controller.ts`).
- **Web layers:** `components/{ui,atoms,molecules,organisms,templates}` render only; data access lives in hooks under `features/<domain>/hooks` built on `lib/api/client.ts`. No `fetch` in components.
- Query keys come from `lib/api/query-keys.ts`; private data sits under `['me', …]`.
- Filters, sort and view are URL search params (validated in the route). Transient UI state stays local.
- The interface is English, left-to-right.

## Data model and isolation

- Schema: `apps/api/prisma/schema.prisma`; SQL migrations in `apps/api/prisma/migrations` (the `rls` migration holds the policies). The generated client lives in `apps/api/src/generated` (git-ignored; `prisma generate` runs before build, typecheck and test).
- **Catalog (global):** `cards` (logical card, never keyed by name; `art_passcodes` holds every artwork id, used to match re-imports), `card_sets` (id is a slug of the name; codes are not unique; `list_complete` is true only when the imported set codes match the source's count, otherwise the UI labels the list partial), `printings` (set + set code + rarity slug + language, deterministic text id). Rarities are text slugs with a known-rarity table in `@ygo/shared`; anything else is stored as `unknown` and reported. `catalog_sync_runs` records every import (owner only).
- **Private (per user):** `profiles`, `tracked_sets`, `inventory_lots` (printing + edition + condition, quantity > 0; edition `unknown` unless the owner says). `user_id` is the Supabase auth uid.
- **Images:** `apps/api/src/images` mirrors catalog images (cache-aside): `GET /images/cards/{small|full}/{passcode}.jpg` and `/images/sets/{setId}.jpg` (public, cached) serve the stored copy or fetch it once from YGOPRODeck, only for cards and sets in the catalog, throttled and size-checked. Browsers never hotlink the source. Storage sits behind `ImageStore`: local disk (`IMAGE_DIR`, default `apps/api/storage/images`, git-ignored) now, Supabase Storage later with approval. Image URLs in responses are API paths; the web resolves them with `assetUrl`. Every printing shows the card's main artwork (the source does not map artworks to printings).
- **Jobs:** `apps/api/src/jobs` is a durable Postgres queue (`jobs` table, owner only) behind `JobQueue`: claims with `FOR UPDATE SKIP LOCKED`, retries with backoff, recovers jobs left running, `pendingKey` (one pending job per key) and `scheduleKey` (one job per occurrence). Modules register handlers with `JobHandlers`. The worker runs in the API process (`JOB_WORKER=on|off`); `CATALOG_DAILY_SYNC=on|off` queues one catalog sync per day from 03:00 UTC. `POST /catalog/sets/:setId/refresh` queues a one-set refresh (10-minute cooldown); `GET /jobs/:id` reports progress (catalog jobs are shared, other jobs only to their requester). Tests turn both off and drive `JobWorker.runOnce(types)`.
- **Prices:** `price_observations` (catalog data, readable by `app_user`) holds printing-level prices only, in integer cents with currency, source, `observed_at` (first seen) and `confirmed_at` (last reported). A row is added only when the amount changes; prices are never deleted or zeroed. YGOPRODeck card-level prices are ignored because they do not describe a printing (Blue-Eyes is $0.16 card-level). `"0"` at the source means unknown. A `prices.sync` job runs daily from 04:00 UTC (`PRICE_DAILY_SYNC=on|off`).
- **Journal:** `purchases`, `pack_openings`, `pack_opening_cards` (private, RLS). `POST /me/openings` adds the cards to the inventory in the same transaction and is idempotent on the client's `idempotencyKey` (201 new, 200 already recorded). A pack from a purchase takes the next free pack and its `splitMinor` share, so shares always sum to the purchase price; unknown prices stay unknown. Deleting an opening removes the copies it added or returns 409 if they are gone. Costs keep their own currency and are never compared with USD values unless they match.
- **Import:** `apps/api/src/catalog/import` — client (throttled, retried, Zod-validated), pure normalizer, writer (one transaction, diff-based upserts, never deletes). Tests use recorded responses in `apps/api/test/fixtures/ygoprodeck`, never the network.
- Every private read or write goes through `PrismaService.withUser(userId, fn)`: one transaction with `SET LOCAL ROLE app_user` and `app.user_id` set, so RLS limits it to that user. Repositories also filter on `userId` explicitly. Never query private tables through `prisma.client` directly.
- Auth: `AuthGuard` is global; mark public routes with `@Public()`. The user comes only from a verified Supabase JWT (JWKS, issuer `<SUPABASE_URL>/auth/v1`, audience `authenticated`).
- Web: all app routes sit under the `_authed` layout route. `/login` and `/auth/callback` are public. Sign-out or a user change removes every `['me', …]` query.

## Tests and databases

- API tests run against real Postgres: `TEST_DATABASE_URL`, or the local cluster from `scripts/dev-postgres.sh` (Linux/WSL only; on Windows run Postgres in Docker and set `TEST_DATABASE_URL` in the shell, since tests do not read `.env`). Setup applies migrations without dropping anything; tests isolate themselves with fresh random user ids. Tokens are signed by a local test key.
- E2E uses its own database (`E2E_DATABASE_URL`, default local `ygo_e2e`), ports 3101/4174, an API in legacy shared-secret JWT mode, and a web build with `VITE_E2E_AUTH=1`, which swaps in a localStorage auth client. That client is never part of a normal build.
- Prisma blocks `migrate reset` and other destructive commands when run by an agent. Do not work around it; ask the user.

## Non-negotiable rules (from the PRD)

1. **Completion counts unique logical cards** against the full set list. Duplicates, extra rarities and cards outside the set never raise it.
2. **Never fabricate data.** Unknown prices are `{ status: 'unknown' }` and are shown as missing, never as 0. Every known price carries source, currency, date and precision. No invented card text, set contents or history points.
3. **Identity comes from the verified session**, never from a client-supplied user id. Every private query is scoped to that user. Public sharing is read-only and explicit.
4. **Catalog is global, inventory is private.** Inventory is aggregated per printing (which includes the language) + edition + condition. Buying a sealed product never adds cards; only an explicit user confirmation does.
5. **Money** is stored in integer minor units with its original currency. Conversions need a dated rate. Box costs split across packs must sum back to the original price.
6. Multi-record changes (pack opening, bulk confirm, import) are transactional and idempotent.
7. AI and MCP writes require explicit user confirmation. Rule legality is checked deterministically, never by the model alone.

## Security

- Service keys (Supabase service role, Anthropic) stay server-side. Only public values may use the `VITE_` prefix.
- Never commit secrets or `.env*` files (`.env.example` holds empty placeholders).

## Working agreements

- Keep changes small and scoped to one PRD area. Commit only when asked.
- Do not deploy, create cloud resources or run migrations against a real (Supabase) database without explicit approval.
