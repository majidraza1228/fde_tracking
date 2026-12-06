# How the Software Factory built this app

This is the record of how FDE Tracker went from an empty repository to three reviewed feature PRs,
using the Claude Code Software Factory from
[software-factory](https://github.com/majidraza1228/software-factory). Every step below happened
on 2026-12-06 in one Claude Code session that acted as the `/ship-ticket` orchestrator.

![FDE Tracker overview](images/1-overview.png)

## The short version
1. **Copied the factory** into a new repo by following `PLAYBOOK.md`, and adapted it from a
   Fastify API to a Vite + React static site.
2. **Proved every gate blocks** what it should before writing any feature code.
3. **Wrote three specs** with testable acceptance criteria (ACs).
4. **Ran each ticket through isolated sub-agents:** planner, then test-writer (failing tests
   first), then builder (code until `npm run verify` is green), then an independent reviewer.
5. **Opened one PR per ticket** with the reviewer verdict and verify log; CI re-ran every gate.
6. **Turned the one human-level problem into a rule** (test-writer must lint its tests).

| Ticket | Tests added | Red run | Verify (green) | Reviewer | PR |
| --- | --- | --- | --- | --- | --- |
| TASK-001 add/edit/delete + starter pack | 18 AC tests + edge cases | 10 failing | 72 tests, 99% statements | APPROVE | #1 |
| TASK-002 spaced reviews + Due today | 40 | 48 failing | 112 tests, 99.3% statements | APPROVE | #2 |
| TASK-003 filters + progress | 22 | 21 failing | 134 tests, 100% statements | APPROVE | #3 |

## Step 1: copy the skeleton (PLAYBOOK "Day 1 morning")
Copied as-is: the stage sub-agents (`.claude/agents/`), slash commands (`.claude/commands/`), hooks
(`.claude/hooks/`), `.claude/settings.json`, git hooks (`.githooks/`), factory scripts
(`scripts/factory/`), CI workflow, PR template, spec template and `test/hooks.test.ts`.

Adapted for a browser app:

| Piece | Change |
| --- | --- |
| `CLAUDE.md` (root, `src/`, `test/`) | New stack, layering (`schema -> store -> storage -> UI`), injected clock, storage and ids, role-based testing |
| Agents | Test via Testing Library + `memoryStorage()`/`fixedClock()` instead of `app.inject()`; reviewer checks old saved data and accessibility |
| Skills | Kept `write-spec` and `pr-review`; replaced `db-migration` with `storage-migration` (safe `localStorage` schema changes) |
| `guard.mjs` | `vite.config.ts` added to the protected quality configs |
| `check-edit.mjs` | Also checks `.tsx` files and `vite.config.ts` |
| `npm run verify` | Secret scan + lint + typecheck + tests with coverage gates (90/85/90/90) **+ production build** |
| CI | Adds the build step; the "no spec, no code" check now covers `src/**/*.tsx` |

The scaffold (app shell, storage, 45 passing tests including the guard self-tests) was the one
direct commit to `main`, because an empty repo has no base branch for a PR. Everything after it
went through PRs.

## Step 2: prove the gates (PLAYBOOK "Day 1 midday")
Each attempt below was made against the real hooks; every one was blocked.

| Attempt | Gate | Result |
| --- | --- | --- |
| Edit `.env` | `guard.mjs` | Blocked: protected secrets file |
| Edit `package-lock.json` | `guard.mjs` | Blocked: protected lockfile |
| Add `it.only(` to a test | `guard.mjs` | Blocked: tests must all run |
| Lower a coverage threshold in `vitest.config.ts` | `guard.mjs` | Blocked: quality gate config |
| Edit `vite.config.ts` | `guard.mjs` | Blocked: quality gate config |
| Write a fake AWS key into `src/` | `guard.mjs` | Blocked: looks like a secret |
| `cat .env` | `guard.mjs` | Blocked: reading a secrets file |
| `git push origin main` | `guard.mjs` | Blocked: pushing directly to main |
| `rm -rf src` | `guard.mjs` | Blocked: recursive force delete |
| Commit with subject "probe change" | `.githooks/commit-msg` | Blocked: needs `TASK-NNN:` or `factory:`/`chore:`/`docs:`/`fix:` |
| Commit a file using `any` | `.githooks/pre-commit` | Blocked: 2 lint errors |
| Introduce a type error | `check-edit.mjs` | Blocked: TS2322 fed back immediately |
| Try to finish with a broken build | `verify-on-stop.mjs` | Blocked: `npm run verify` failed |

A normal source edit was allowed (exit 0), so the gates are not just blocking everything.

## Step 3: specs (no spec, no code)
Each ticket got a spec in `specs/` from `_template.md`: Problem, Scope **In and Out**, numbered
Given/When/Then acceptance criteria, interface changes, and non-functional rules. Each includes a
backward-compatibility AC (data saved by the previous version must still load) and an error AC.

- [TASK-001](../specs/TASK-001-manage-topics.md): add, edit and delete topics, starter FDE pack (8 ACs)
- [TASK-002](../specs/TASK-002-spaced-review.md): spaced-repetition reviews and a "Due today" queue (8 ACs)
- [TASK-003](../specs/TASK-003-filter-and-progress.md): filter, search and progress summary (8 ACs)

## Step 4: the pipeline, ticket by ticket
Each stage was a separate sub-agent with a fresh context, so no agent graded its own work. The
orchestrator never wrote feature code or tests. Every agent's output is still in the spec: Design,
Implementation plan, ticked ACs and Review notes.

### TASK-001: add, edit and delete topics
- **Planner**: 7-step plan. Zod defaults so data saved by the scaffold still loads; rejected bumping
  the storage key to `v2` with a migration as more code for the same result. Flagged that two
  existing scaffold tests would need updating because of the new first-run starter pack.
- **Test-writer**: AC-named tests in `test/store.test.ts` and `test/topics.test.tsx`. Red run:
  10 failing for the right reasons (missing module, missing UI).
- **Builder**: made all 72 tests pass, but `npm run verify` **stopped at lint**: 5 errors were in
  the test-writer's file. The builder is not allowed to edit tests, so it stopped and handed back
  instead of working around it.
- **Test-writer (second pass)**: fixed the 5 lint errors without weakening any assertion.
- **Reviewer**: APPROVE. Re-ran verify itself, and checked React StrictMode double-mounting with a
  throwaway test to confirm the starter pack saves the same ids it shows. It also noted that the
  factory rule change should be its own `factory:` commit, which it now is.

### TASK-002: spaced-repetition reviews
- **Planner**: 10 steps, following the `storage-migration` skill (four new fields, each with a
  default, no key bump). Stated two judgement calls for the reviewer to check.
- **Test-writer**: 40 AC-named tests, including a 13-case table for the interval rules and the
  180-day cap. Linted first (the new rule). Red run: 48 failing.
- **Builder**: green on the first pass: 112 tests, 99.3% statement coverage.
- **Reviewer**: APPROVE. Also re-ran the whole suite with the machine time zone set to UTC+14 and
  UTC-11 to prove "today" and due dates do not shift by time zone.

### TASK-003: filters and progress
- **Planner**: 7 steps. Checked accessible-name collisions with existing controls (for example a
  second `role="status"` would have broken a TASK-001 test) and designed around them.
- **Test-writer**: 22 AC-named tests. Red run: 21 failing; 1 passes on purpose because it guards
  existing behaviour.
- **Builder**: green on the first pass: 134 tests, 100% statement coverage.
- **Reviewer**: APPROVE, with one suggested extra test (Due today ignores filters).

## Step 5: PRs and CI
Each ticket was committed as `TASK-NNN: <title>` (the `pre-commit` hook re-ran secrets, lint, types
and tests on every commit) and opened as a PR from the template with the verdict and verify log.
CI ran both factory checks on every PR: "Secrets, lint, typecheck, test, coverage, build" and "Spec
linked and reviewed" (which fails any `src/` change without a spec carrying `**Verdict:** APPROVE`).

The tickets touch the same files, so the PRs were stacked: #2 based on #1, and #3 on #2. GitHub
only retargets a stacked PR to `main` when the merged PR's branch is deleted. Here it was not, so
#2 merged into the TASK-001 branch instead of `main`. #3 was then retargeted to `main` and carries
TASK-002 and TASK-003 together. Lesson: delete the branch on merge (or enable "Automatically delete
head branches" in the repo settings), or retarget the next PR before merging it.

## What the factory caught, and what changed because of it
| Caught | By | Outcome |
| --- | --- | --- |
| Lint errors in tests the builder may not touch | `npm run verify` inside the builder | New rule in `.claude/agents/test-writer.md`: run `npx eslint test` before handing off. TASK-002 and TASK-003 had no such hand-back. |
| Scaffold tests made obsolete by new behaviour | planner | Listed in the plan up front, so the test-writer changed exactly those two |
| Stacked PR merged into its parent branch, not `main` | human merge, spotted afterwards | #3 retargeted to `main`; process note added above |
| Time-zone bugs in due dates | reviewer | Suite re-run in two extreme time zones; none found |
| Label collisions breaking role-based tests | planner | Designed around before any code |

## Honest notes
- The sub-agents ran inside a cloud Claude Code session started in the `software-factory` repo, so
  this repo's Claude Code hooks were not loaded live into that session. The gates were still
  enforced: each hook was exercised directly (step 2), `verify-on-stop.mjs` was run after every
  build stage and its log checked for `exit: 0`, the git hooks ran on every commit, and CI re-ran
  everything. When you run `claude` inside this repo, the hooks in `.claude/settings.json` load
  automatically.
- One planner run reported it lacked Grep/Glob and found files by reading likely paths. Worth
  checking the agent `tools:` line if you see the same.

## Do it yourself
```bash
claude                                        # inside this repo; hooks and CLAUDE.md load
/new-spec "Export and import topics as a JSON backup"
npm run factory:wt -- new TASK-004
cd ../fde_tracking-worktrees/task-004 && claude "/ship-ticket specs/TASK-004-*.md"
npm run factory:trace                         # what the hooks saw
```
