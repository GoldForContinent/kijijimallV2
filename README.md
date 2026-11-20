# PataKaribu

PataKaribu is a hyperlocal commerce app for Kenyan neighbourhoods, built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Drizzle ORM**, and **Supabase Postgres**.

The product supports multiple business flows (shop, menu, reorder, pharmacy, housing/listings/services), vendor/rider/admin operations, order tracking, and neighbourhood-focused commerce experiences.

> Source-of-truth for trade/flow configuration lives in [`src/lib/catalogue.ts`](src/lib/catalogue.ts).

## Repo workflow (mandatory)

This repo uses **only two long-lived branches**:

| Branch | Purpose | Deploy |
|---|---|---|
| `dev` | Test/integration branch. Do all work here first. | Vercel preview |
| `main` | Production branch. | Production (Vercel) |

Rules (see [`AGENTS.md`](AGENTS.md)):
- Work on `dev` (`git checkout dev && git pull origin dev`), commit and push to `dev`.
- **Never** push feature commits directly to `main`.
- Merge `dev` → `main` and push `main` **only when the owner explicitly asks to ship/merge**.
- Commit prefixes: `feat:`, `fix:`, `chore:` (or `refactor:`/`docs:`/`test:` when appropriate).

## Local setup

### Prerequisites
- Node.js (LTS recommended) and npm
- Access to the Supabase project/env vars (for a working DB-backed app)
- Optional but recommended for migration ops: Supabase CLI

### Install
```bash
npm install
```

### Environment variables
1. Copy `.env.example` to `.env.local`.
2. Fill in required values (do **not** commit `.env.local`).

Common variables (see `.env.example`):
- `DATABASE_URL` (**required**) – Supabase Postgres connection string (transaction pooler recommended for serverless/Vercel)
- `DIRECT_URL` (optional) – direct DB connection for migration/admin tasks
- `SESSION_SECRET` – long random secret for session cookie signing (falls back to `DATABASE_PASSWORD` if unset; do not rely on repo defaults)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` – Supabase app/API keys as needed
- `DEMO_LOGIN` – one-tap demo login toggle (leave unset in production; admins excluded even when enabled)
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (optional) – caching/infra integrations

**Secrets policy:** never commit `.env.local`, service role keys, DB passwords, GitHub tokens, or other credentials. Never paste secrets into commits, PRs, or chat logs.

### Run locally
```bash
npm run dev
```
- Dev server uses `next dev --webpack` (Turbopack is not used).
- Build/start:
```bash
npm run build
npm start
# or detached (Windows PowerShell script):
npm run start:bg
```

## Database & migrations (Supabase Postgres)

- **Canonical schema:** `src/db/schema.pg.ts` (Postgres). Do not reintroduce SQLite.
- **Migrations:** SQL migrations live in `supabase/migrations/` (e.g. `000N_name.sql`).
- **Apply a migration (linked project):**
```bash
supabase db query --linked -f supabase/migrations/000N_name.sql
```
- **Schema change workflow (typical):**
  1. Edit `src/db/schema.pg.ts`
  2. Generate migration: `npx drizzle-kit generate`
  3. Apply via `drizzle-kit push` or direct SQL/migration execution as appropriate
- Drizzle config: `drizzle.config.ts`

> Some historical/local scripts may exist for data migration/seed utilities; prefer the Supabase/Postgres workflow above for production schema changes.

## Test, lint, typecheck, and audit commands

```bash
# TypeScript (must be clean before push)
npm run typecheck      # tsc --noEmit
npx tsc --noEmit

# Lint
npm run lint

# Tests
npm test               # vitest run

# Combined checks
npm run check          # typecheck + lint + test

# Security/dependency audit
npm audit
npm audit --audit-level=high
```

Notes:
- CI/security workflows run dependency audits (see `.github/workflows/ci.yml`, `.github/workflows/security-audit.yml`). Local `node_modules` state can affect local lint/tsc behavior; CI uses clean installs (`npm ci`).
- Fix lint/type issues in touched files; avoid unrelated baseline churn unless intentionally addressing it.

## Deployment

- **Platform:** Vercel (preview deployments from `dev`, production from `main`)
- **Environment variables:** set in Vercel dashboard (`DATABASE_URL`, `DATABASE_PASSWORD`/`SESSION_SECRET` as configured, Supabase keys, etc.) — never hard-code secrets
- **Ship process:** validate on `dev` preview, then merge `dev` → `main` only on explicit owner approval (see workflow above)

## Project notes

- `src/lib/catalogue.ts` defines supported business types/groups/flows and should remain the source of truth.
- API route handlers should stay thin (parse/authz/delegate/respond); domain logic belongs in `src/lib/**` (and server modules when introduced).
- UI refactors should be incremental and behavior-preserving, extracting cohesive components/hooks from large modules as touched.
- Test/demo users for manual testing should use `prodtest*` / `admintest*` naming and be deleted after testing.

## Useful docs

- [`AGENTS.md`](AGENTS.md) – mandatory working rules (branches, deploy, secrets, DB, conventions)
- [`MAINTAINABILITY_CHECKLIST.md`](MAINTAINABILITY_CHECKLIST.md) – maintainability/refactor progress and verification log
- [`SECURITY_CHECKLIST.md`](SECURITY_CHECKLIST.md), [`AUTHORIZATION_MATRIX.md`](AUTHORIZATION_MATRIX.md) – security hardening and authz/route controls
- [`README-POSTGRES.md`](README-POSTGRES.md) – additional Postgres/Supabase notes (historical/contextual; prefer this README + AGENTS for current workflow)
