# Yu-Gi-Oh! Collection App

Track a physical Yu-Gi-Oh! collection: set completion, binder views, pack openings, decks and
valuation. Requirements live in the project's Notion PRD. See `AGENTS.md` for the stack,
conventions and rules.

> Phase 1 serves **sample data** from the API. Set lists, codes and rarities are illustrative and
> no prices are shown.

## Getting started

Requires Node 22+ and pnpm 10 (`corepack enable`).

```bash
pnpm install
```

```bash
cp .env.example .env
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
