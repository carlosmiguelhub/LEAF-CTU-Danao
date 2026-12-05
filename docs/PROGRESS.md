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

## Phase 2: scoring module — done 2026-12-05
- `src/modules/sast/`: `instrument.ts` (30 items, 3 parts, 5..1 scale, short labels ≤ 9 chars),
  `scoring.ts` (part means half up, overall rounded UP, O/VS/S/F/U, flagged = S or lower, form validation,
  report names), `aggregate.ts` (per class, per instructor pooled across classes, per item, per college report).
- Integer hundredths throughout, so 4.195 → 4.20 exactly.
- 39 tests written first: boundaries, all-5s, all-1s, missing answer rejected, SPEC worked example
  (4.84 / 4.30 / 3.33 → 4.16 VS), multi-class pooling, and a check that the migration's 30 items match
  `instrument.ts` word for word.

## Next: Phase 3 — SAO sign-in, 2FA and admin shell
Needs a Supabase project (or `pnpm supabase start` with Docker Desktop running) to sign in for real.
Without it, the UI and requireAdmin() can be built and unit-tested; the Playwright TOTP test waits for Supabase.
