# FDE Tracker: project context

Loaded into every Claude Code session in this repo. Nested `CLAUDE.md` files in `src/`, `test/` and
`specs/` add rules for those directories. Keep all of them short, factual and current.

## What this is
A personal study tracker for Forward Deployed Engineer (FDE) topics: each topic has a category,
status, confidence, notes and a next review date (spaced repetition). Static single-page app:
Vite + React 19 + TypeScript + Zod, data in the browser's `localStorage`, no backend. It is built and
maintained through a spec-driven Claude Code "Software Factory".

## Commands
- `npm run dev`: start the app with hot reload on http://localhost:5173
- `npm run build`: typecheck and build the static site into `dist/`
- `npm run verify`: secret scan + lint + typecheck + tests with coverage gates + build. **Must pass before any PR.**
- `npm run factory:wt -- new TASK-NNN`: isolated git worktree + branch for a ticket
- `npm run factory:trace`: summary of the last session's hook trace (blocks, edits, verify runs)

## Layout
- `src/`: app (`App.tsx`, `clock.ts`, `topics/schema.ts`, `topics/store.ts`, `topics/storage.ts`,
  `ui/`); see `src/CLAUDE.md`
- `test/`: Vitest + Testing Library in jsdom; see `test/CLAUDE.md`
- `specs/`: one spec per ticket; see `specs/CLAUDE.md`
- `.claude/agents/`: stage sub-agents. `.claude/skills/`: reusable procedures. `.claude/hooks/`: gates
- `scripts/factory/`: worktrees, parallel runs, secret scan, trace report. `.githooks/`: git gates
- `.factory/` (git-ignored): traces and verify logs for human inspection

## Conventions
- ESM, strict TS (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`); imports without file suffixes
- Saved data is validated with Zod on load; bad data never crashes the app
- Pure logic lives in `src/topics/store.ts`; components only render and call it
- Accessible UI: every control has a label; tests find elements by role and name
- No new runtime dependencies without saying why in the spec. No `console.log` in `src/`. No backend calls
- Commit subjects start with `TASK-NNN:` (or `factory:`, `chore:`, `docs:`, `fix:`)

## The pipeline: Plan -> Design -> Build -> Test -> PR
| Stage | Who | Output |
| --- | --- | --- |
| Spec | human or `/new-spec` (write-spec skill) | `specs/TASK-NNN-*.md`, status `ready` |
| Plan + Design | `planner` agent | Design + Implementation plan sections, status `planned` |
| Test (red) | `test-writer` agent | failing AC-named tests, status `in_progress` |
| Build (green) | `builder` agent | smallest `src/` change, `npm run verify` green, status `in_review` |
| Review | `reviewer` agent (or `/review-pr`) | verdict in Review notes |
| PR | `/ship-ticket` orchestrator | PR with verdict, trace summary, verify log |

No spec, no code. Run one ticket with `/ship-ticket specs/<file>.md`; run several with
`/parallel-tickets TASK-002 TASK-003` (one worktree each, never on `main`).

## Guardrails (enforced by hooks; do not try to bypass)
- Protected: `.env*`, lockfile, `.git/`, `.githooks/`, `.claude/hooks/`, `.claude/settings.json`,
  CI workflows, `scripts/factory/`, and quality configs (tsconfig, eslint, vite, vitest)
- No secrets in code or commands; read them from env vars and document in `.env.example`
- Never skip tests, weaken thresholds, use `--no-verify`, force push, push to `main`, or `rm -rf`
