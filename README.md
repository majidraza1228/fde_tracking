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
Every merge to `main` runs the checks, builds the app and publishes it with GitHub Pages to
<https://majidraza1228.github.io/fde_tracking/>. Each visitor's topics stay in their own browser.

One-time setup: in **Settings > Pages**, set **Source** to **GitHub Actions**. If that was done after a
merge, open **Actions > Publish to GitHub Pages** and choose **Run workflow**.

`npm run build` also produces a plain static folder (`dist/`) with relative asset paths, so Netlify,
Vercel or Cloudflare Pages work too (build command `npm run build`, output `dist`).

## Ship a new feature yourself (Claude Code CLI or Claude desktop app)
New to this? Machine setup, the desktop-app path and troubleshooting are in the factory's
[getting-started guide](https://github.com/majidraza1228/software-factory/blob/main/docs/GETTING-STARTED.md).
Lines starting with `#   /` below are typed **inside Claude**, not in the terminal.
Every feature goes through the factory. Run these in order.

```bash
# 1. One-time setup: Node 20+, git, Claude Code and the GitHub CLI
npm install -g @anthropic-ai/claude-code
claude            # sign in once, then /exit
gh auth login     # /ship-ticket pushes the branch and opens the PR

# 2. Get the repo
mkdir -p ~/factory && cd ~/factory
git clone https://github.com/majidraza1228/fde_tracking.git
cd fde_tracking && npm install      # also points git at .githooks/

# 3. Write the spec (inside Claude; hooks and CLAUDE.md load automatically)
claude
#   /new-spec "Export and import topics as a JSON backup"
#   read specs/TASK-004-*.md, fix the acceptance criteria if needed, then /exit

# 4. Give the ticket its own worktree and branch (main is never touched)
ls specs/TASK-004-*                 # note the exact file name
npm run factory:wt -- new TASK-004

# 5. Ship it: planner -> test-writer -> builder -> reviewer -> PR
cd ../fde_tracking-worktrees/task-004
claude "/ship-ticket specs/TASK-004-json-backup.md"   # use the exact name from step 4

# 6. Inspect before you read the diff (run inside the worktree)
npm run factory:trace               # what the hooks saw and blocked
cat .factory/runs/latest-verify.log # must show exit: 0
```

**Using the Claude desktop app instead?** Open the **Code** tab, start a session with the **Local**
environment and **Open folder…** set to `~/factory/fde_tracking`, run `npm install` in the terminal pane
(**Ctrl+`**), and type `/new-spec "..."` in the prompt box. After `npm run factory:wt -- new TASK-004`,
start a new session with the folder `~/factory/fde_tracking-worktrees/task-004` and type
`/ship-ticket specs/TASK-004-<slug>.md`. The same hooks and agents run.

Then review the PR on GitHub (CI must be green) and merge it. Clean up with
`cd ~/factory/fde_tracking && npm run factory:wt -- remove TASK-004`. For several tickets at once:
`/parallel-tickets TASK-005 TASK-006`. Turn on "Automatically delete head branches" in the repo
settings so stacked PRs retarget to `main` after each merge.

## Add study topics with the agent
The `add-study-topics` skill researches what is new in how OpenAI and Claude build agents, writes a few
system design questions with study notes, and opens a pull request. Nothing reaches the app until you merge
it; after that the questions appear under **New topics**. To run it yourself, open Claude Code in this repo
and type `/add-study-topics`, or name a subject: `/add-study-topics agent memory`. Edit
[`content/subjects.md`](content/subjects.md) to change what it looks for.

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

See [`docs/HOW-THE-FACTORY-BUILT-THIS.md`](docs/HOW-THE-FACTORY-BUILT-THIS.md) for a step-by-step record of the factory building this app, `AGENTS.md` for the rules every agent follows (Claude Code, Copilot, Codex; `CLAUDE.md` imports it), `PLAYBOOK.md` for the rollout, and `docs/backlog.md`
for what is next.
