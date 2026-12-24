# FDE Tracker: rules for every coding agent

This file is the single source of project rules for every coding agent: Claude Code, GitHub Copilot,
OpenAI Codex, Cursor and others. `CLAUDE.md` imports it, so **edit rules here, not in `CLAUDE.md`**.
Nested `AGENTS.md` files in `src/`, `test/` and `specs/` add rules for those directories; the closest
one to the file you are changing wins. Keep all of them short, factual and current.

## What this is
A personal study tracker for Forward Deployed Engineer (FDE) topics: each topic has a category,
status, confidence, notes and a next review date (spaced repetition). Static single-page app:
Vite + React 19 + TypeScript + Zod, data in the browser's `localStorage`, no backend. It is built and
maintained through a spec-driven "Software Factory".

## Commands
- `npm ci`: install (Node 20+). This also points git at `.githooks/`
- `npm run dev`: start the app with hot reload on http://localhost:5173
- `npm run build`: typecheck and build the static site into `dist/`
- `npm run verify`: secret scan + lint + typecheck + tests with coverage gates + build. **Must pass before any PR.**
- `npm run factory:wt -- new TASK-NNN`: isolated git worktree + branch for a ticket
- `npm run factory:trace`: summary of the last Claude Code session's hook trace

## Layout
- `src/`: app (`App.tsx`, `clock.ts`, `topics/schema.ts`, `topics/store.ts`, `topics/storage.ts`,
  `ui/`); see `src/AGENTS.md`
- `content/`: study topics written by the topic agent (`topics/*.json`) and the subjects that steer it
- `test/`: Vitest + Testing Library in jsdom; see `test/AGENTS.md`
- `specs/`: one spec per ticket; see `specs/AGENTS.md`
- `.claude/agents/`: the instructions for each pipeline stage (any agent can read and follow them).
  `.claude/skills/`: reusable procedures. `.claude/hooks/`: Claude Code gates
- `scripts/factory/`: worktrees, parallel runs, secret scan, trace report. `.githooks/`: git gates
- `.factory/` (git-ignored): traces and verify logs for human inspection

## Conventions
- ESM, strict TS (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`); imports without file suffixes
- Saved data is validated with Zod on load; bad data never crashes the app
- Pure logic lives in `src/topics/store.ts`; components only render and call it
- Accessible UI: every control has a label; tests find elements by role and name
- No new runtime dependencies without saying why in the spec. No `console.log` in `src/`. No backend calls
- Commit subjects start with `TASK-NNN:` (or `factory:`, `chore:`, `docs:`, `fix:`)

## The pipeline: Spec -> Plan -> Test -> Build -> Review -> PR
**No spec, no code.** Every change starts from a spec in `specs/` with status `ready`. Do the stages
in order and do not skip one. Each stage's full instructions are in the file named in the table.

| Stage | Instructions | Output |
| --- | --- | --- |
| Spec | `.claude/skills/write-spec/SKILL.md` | `specs/TASK-NNN-*.md`, status `ready` |
| Plan + Design | `.claude/agents/planner.md` | Design + Implementation plan sections, status `planned` |
| Test (red) | `.claude/agents/test-writer.md` | failing tests named by AC id, status `in_progress` |
| Build (green) | `.claude/agents/builder.md` | smallest `src/` change, `npm run verify` green, status `in_review` |
| Review | `.claude/agents/reviewer.md` | verdict in the spec's Review notes |
| PR | `.claude/commands/ship-ticket.md` (PR step) | PR that links the spec, with the verdict and verify result |

- Work on a branch named `feat/task-NNN-...` (or in a worktree from `npm run factory:wt`), never on `main`.
- Write the tests before the code, and do not change tests in the Build stage to make them pass.
- A PR that changes `src/` must also update its `specs/TASK-*.md`, and that spec must hold the
  reviewer's `**Verdict:** APPROVE`. CI fails the PR otherwise.

**Content-only exception.** A PR that only adds files to `content/topics/` changes no code, so it needs no
spec or reviewer verdict. It follows `.claude/skills/add-study-topics/SKILL.md` instead, and still needs
`npm run verify`, green CI and a human merge. If it touches anything else, the full pipeline applies.

How each tool runs it:
- **Claude Code**: `/new-spec "<idea>"`, then `/ship-ticket specs/<file>.md` (runs every stage with
  sub-agents); `/parallel-tickets TASK-002 TASK-003` for several. The factory itself comes from
  [software-factory](https://github.com/majidraza1228/software-factory).
- **GitHub Copilot, Codex and other agents**: these do not run Claude Code's slash commands or hooks.
  Follow the table above by hand, one stage at a time, reading each stage's instruction file. If the
  task you were given has no spec, write the spec first and stop for a human to approve it.

## Guardrails (never bypass, whichever agent you are)
Claude Code enforces these with hooks; for every agent the git hooks (`.githooks/`) and CI enforce
the same rules again, so a bypass only fails later.
- Do not edit protected files: `.env*`, `package-lock.json`, `.git/`, `.githooks/`, `.claude/hooks/`,
  `.claude/settings.json`, `.github/workflows/`, `scripts/factory/`, and quality configs (`tsconfig*`,
  `eslint.config.*`, `vite.config.*`, `vitest.config.*`). Humans own these; propose a change in the
  PR description instead.
- No secrets in code, tests, docs or commands; read them from env vars and document in `.env.example`
- Never skip or delete tests (`.skip`, `.only`, `.todo`, `xit`), weaken coverage thresholds, use
  `--no-verify`, force push, push to `main`, or run `rm -rf`
