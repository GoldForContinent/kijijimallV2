# KijijiMall — Agent Working Rules

> This file is read by every AI agent and human working on this project.
> Follow it **every time** — no exceptions, no "I'll just push to main this once".

## The only two branches

| Branch | What it is | Vercel deploys |
|--------|------------|----------------|
| `dev`  | **Test branch.** All work happens here first. | Preview URL (`kijijimall-v2-git-dev-…`) |
| `main` | **Production branch.** Live site. | Production URL (`kijijimall-v2-forcontinent.vercel.app`) |

There are **no** other long-lived branches. Do not recreate `test` or `production` — they were deleted on purpose.

## The workflow (mandatory)

```bash
# 1. Start on dev — never directly on main
git checkout dev
git pull origin dev

# 2. Do the work, commit, push to dev
git add .
git commit -m "feat: short description"
git push origin dev

# 3. Test on the dev preview link (Vercel builds it automatically)
#    Share that URL with the owner. Fix issues on dev, push again.

# 4. Only when the owner says "ship it" / "merge to production":
git checkout main
git pull origin main
git merge dev --no-edit
git push origin main
```

**Rules:**
1. **Never** `git push origin main` directly from a feature commit. Merge from `dev` first.
2. **Never** create files / branches / commits on `main` unless you are in step 4.
3. If you accidentally committed on `main`, move it: `git branch dev <sha>` then reset `main` back.
4. Commit messages: `feat:`, `fix:`, `chore:` prefix + short description.

## Before you push

```bash
npx tsc --noEmit       # must be clean
npm run lint           # fix any errors, ignore pre-existing warnings in unrelated files
```

## Secrets — never commit these

- `.env.local` (your local secrets) — already git-ignored
- Any Supabase `service_role` key, DB password, or GitHub token — never in code, never in a commit message, never pasted in chat
- Tests must use `prodtest*` / `admintest*` demo users; delete them after testing

## DB & deploy

- Database is **Supabase Postgres** (`src/db/schema.pg.ts` is canonical). Never reintroduce SQLite.
- Migrations go in `supabase/migrations/` as `000N_name.sql` and must be run with:
  ```bash
  supabase db query --linked -f supabase/migrations/000N_name.sql
  ```
- Schema changes: edit `schema.pg.ts`, run `npx drizzle-kit generate`, apply via `drizzle-kit push` or direct SQL.
- Vercel env vars (`DATABASE_URL`, `DATABASE_PASSWORD`, Supabase keys) are set in the dashboard — never hard-code them.

## Pull requests

When opening a PR from `dev` → `main`, describe:
- What changed and why
- How you tested it (local + preview link)
- Any DB migration included (yes/no)

---

*If unsure which branch you're on, run `git branch` first. If you're on `main`, switch to `dev` before making changes.*
