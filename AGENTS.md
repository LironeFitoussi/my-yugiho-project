# Yu-Gi-Oh! Collection App — Agent Guide

Multi-user app for tracking a physical Yu-Gi-Oh! collection, with a shared global catalog, private
per-user collections, set completion, a pack-opening journal, decks, valuation, AI card scanning
and an MCP server.

**The source of truth for requirements is the Notion PRD "Yu-Gi-Oh! Collection App – PRD ויומן
החלטות"** (parent page "Yu-Gi-Oh! – מרכז האוספים"). Read the relevant section before building a
feature. Items it still marks as open must be decided with the user, not assumed.

## Status

Phase 1 is done: monorepo, NestJS API serving **sample data** from in-memory repositories, and
the React SPA with Collections, Set (grid, table, binder) and Card pages. Other routes are
placeholders. Phase 2 adds the Prisma data model, Supabase Auth (Google) and the real catalog.

## Stack

pnpm workspaces · TypeScript 6 (strict) · Zod 4

| Package           | What                                                                                                                                           |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared` | Zod schemas and types shared by API and web (the API contract), `computeCompletion`                                                            |
| `apps/api`        | NestJS 12 (ESM) modular monolith, REST + Swagger at `/docs`                                                                                    |
| `apps/web`        | React 19 + Vite 8 SPA, TanStack Router (file routes) / Query / Table, Tailwind CSS v4, shadcn/ui-style components on `radix-ui`, Atomic Design |

Planned (PRD): Supabase (Postgres, Auth, Storage), Prisma, Render (static site + web service),
Postgres-backed job queue, Anthropic API for scanning, MCP server.

## Commands

| Task                                     | Command                                                         |
| ---------------------------------------- | --------------------------------------------------------------- |
| Install                                  | `pnpm install`                                                  |
| Dev (shared watch, API :3001, web :5173) | `pnpm dev`                                                      |
| Lint / format / typecheck                | `pnpm lint` · `pnpm format` · `pnpm typecheck`                  |
| Unit + integration tests                 | `pnpm test`                                                     |
| Build                                    | `pnpm build`                                                    |
| E2E (after `pnpm build`)                 | `pnpm test:e2e`                                                 |
| OpenAPI JSON                             | `pnpm --filter @ygo/api openapi` → `apps/api/dist/openapi.json` |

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

## Non-negotiable rules (from the PRD)

1. **Completion counts unique logical cards** against the full set list. Duplicates, extra rarities and cards outside the set never raise it.
2. **Never fabricate data.** Unknown prices are `{ status: 'unknown' }` and are shown as missing, never as 0. Every known price carries source, currency, date and precision. No invented card text, set contents or history points.
3. **Identity comes from the verified session**, never from a client-supplied user id. Every private query is scoped to that user. Public sharing is read-only and explicit.
4. **Catalog is global, inventory is private.** Inventory is aggregated per printing + language + condition. Buying a sealed product never adds cards; only an explicit user confirmation does.
5. **Money** is stored in integer minor units with its original currency. Conversions need a dated rate. Box costs split across packs must sum back to the original price.
6. Multi-record changes (pack opening, bulk confirm, import) are transactional and idempotent.
7. AI and MCP writes require explicit user confirmation. Rule legality is checked deterministically, never by the model alone.

## Security

- Service keys (Supabase service role, Anthropic) stay server-side. Only public values may use the `VITE_` prefix.
- Never commit secrets or `.env*` files (`.env.example` holds empty placeholders).

## Working agreements

- Keep changes small and scoped to one PRD area. Commit only when asked.
- Do not deploy, create cloud resources or run migrations against a real database without explicit approval.
