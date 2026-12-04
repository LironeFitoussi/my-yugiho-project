# Yu-Gi-Oh! Collection App

Track a physical Yu-Gi-Oh! collection: set completion, binder views, pack openings, decks and
valuation. Requirements live in the project's Notion PRD. See `AGENTS.md` for the stack,
conventions and rules.

> The database is seeded with a **sample** catalog. Set lists, codes and rarities are
> illustrative, and no prices are shown, until the real catalog import lands.

## Getting started

Requires Node 22+, pnpm 10 (`corepack enable`) and either local Postgres binaries or a
Postgres URL.

```bash
pnpm install
```

```bash
cp .env.example .env
```

Start a local Postgres and copy the printed URLs into `.env` (`DATABASE_URL` and `DIRECT_URL`
can both use the first one locally):

```bash
pnpm db:start
```

```bash
pnpm --filter @ygo/api db:deploy
```

Sign-in needs a Supabase project with the Google provider enabled and
`http://localhost:5173/auth/callback` in its allowed redirect URLs. Put `SUPABASE_URL`,
`VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`. After your first sign-in, seed sample
cards for your account (your user id is in Supabase under Authentication, Users):

```bash
SEED_USER_IDS=<your-user-id> pnpm --filter @ygo/api db:seed
```

```bash
pnpm dev
```

- Web: http://localhost:5173
- API: http://localhost:3001 (Swagger UI at http://localhost:3001/docs)

## Checks

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

```bash
pnpm test:e2e
```

## Layout

```
apps/api         NestJS REST API
apps/web         React SPA
packages/shared  Zod schemas and types shared by both
```
