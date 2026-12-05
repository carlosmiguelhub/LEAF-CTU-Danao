# Progress

Phases from "LEAF build guide implementing with Claude Code.md". Newest last.

## Phase 0: scaffold, tokens, UI kit — done 2026-12-05
- Next.js 16.4.5 (App Router) + React 19.3, TypeScript strict (+ noUncheckedIndexedAccess), Tailwind 4, Zod 4,
  ESLint 9, Prettier, Vitest 5, Playwright. pnpm 10.
- Tokens: `scripts/gen-tokens.mjs` writes `src/styles/tokens.css` (@theme inline, names -> CSS vars),
  `student.css` (.theme-student) and `sao.css` (.theme-sao), with exact values from the Stitch tailwind configs.
- Fonts: Roboto, Inter, JetBrains Mono via next/font. Material Symbols subset to `ICON_NAMES`.
- Student kit: AppBar, BottomNav, Card, PillButton, TextField, StatusChip, ProgressBar, StudentFrame.
- SAO kit: Sidebar (9 items + active period pill), TopBar, StatCard, DataTable, Badge + VdBadge, Button, Input.
- `/dev/kit` shows everything on both themes (404 in production). e2e: `tests/e2e/kit.spec.ts`.
- Supabase: placeholder `.env.local` only.

## Phase 1: database schema — done 2026-12-05
- Migrations in `supabase/migrations/` (core, evaluation, rules, security) + `supabase/seed.sql` (4 colleges,
  5 programs, current semester). `supabase/config.jsonc` from `supabase init` (defaults).
- All spec rules enforced in Postgres: open/close/cancel periods, class freeze + close snapshot, one response per
  student per class per period, one period per class per semester, one open period, submit needs 30 answers and
  computes the score, submitted forms locked except an audited SAO void, append-only audit log, no truncate.
- RLS on every table, no policies; anon/authenticated hold no privileges; functions service-role only.
- `tests/db/schema.test.ts`: 22 tests on PGlite (in-memory Postgres) — runs in `pnpm test`, no Docker needed.
- `src/lib/db/server.ts`: server-only service-role client; throws `DbNotConfiguredError` while placeholders.
- **Not done (needs a live Supabase):** `pnpm supabase db reset` on the real stack, generated types (`pnpm db:types`).
