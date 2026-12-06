# FDE Tracker

A personal tracker for reviewing **Forward Deployed Engineer (FDE)** topics: coding, system design,
LLMs and agents, data, cloud, customer scenarios and behavioral stories. Each topic gets a status,
a confidence score, notes and a next review date, so the topics you are weakest on come back first.

It is a static single-page app (Vite + React + TypeScript). Your data stays in your browser's
`localStorage`; there is no server and no account.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/
```

## Deploy for free
`npm run build` produces a plain static folder (`dist/`) with relative asset paths. Connect this repo
to Netlify, Vercel or Cloudflare Pages (build command `npm run build`, output `dist`), or publish
`dist/` with GitHub Pages.

## How it is built: a Claude Code Software Factory
Every change goes through the same pipeline, copied from
[software-factory](https://github.com/majidraza1228/software-factory) using its `PLAYBOOK.md`:

1. **Spec** in `specs/TASK-NNN-*.md` with testable acceptance criteria (`/new-spec`).
2. **Plan + Design** by the `planner` sub-agent.
3. **Tests first** (red) by the `test-writer` sub-agent, one test per acceptance criterion.
4. **Build** (green) by the `builder` sub-agent, until `npm run verify` passes.
5. **Review** by an independent `reviewer` sub-agent, which records a verdict in the spec.
6. **PR** with the verdict, hook trace and verify log (`/ship-ticket specs/TASK-NNN-*.md`).

Deterministic gates block bad code before a human reviews it:

| Gate | Where | Blocks |
| --- | --- | --- |
| `guard.mjs` (PreToolUse) | `.claude/hooks/` | edits to protected files and quality configs, secrets, `.skip/.only`, dangerous shell commands |
| `check-edit.mjs` (PostToolUse) | `.claude/hooks/` | lint or type errors right after each edit |
| `verify-on-stop.mjs` (Stop) | `.claude/hooks/` | ending a turn while `npm run verify` fails |
| `pre-commit`, `commit-msg` | `.githooks/` | secrets, lint, type, test failures; commits without a ticket id |
| CI | `.github/workflows/ci.yml` | the same checks plus build, and `src/` changes without an approved spec |

See [`docs/HOW-THE-FACTORY-BUILT-THIS.md`](docs/HOW-THE-FACTORY-BUILT-THIS.md) for a step-by-step record of the factory building this app, `CLAUDE.md` for the rules agents follow, `PLAYBOOK.md` for the rollout, and `docs/backlog.md`
for what is next.
