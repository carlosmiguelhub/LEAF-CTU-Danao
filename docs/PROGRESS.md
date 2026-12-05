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
