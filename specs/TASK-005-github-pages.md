---
id: TASK-005
title: Publish the app to GitHub Pages from CI
status: ready        # draft | ready | planned | in_progress | in_review | done
owner: majidraza1228
---

# TASK-005: Publish the app to GitHub Pages from CI

## Problem
FDE Tracker only runs on a computer that has cloned the repo and installed Node. People asked to
review it cannot try it from a link. The app is already a static build with no backend, so GitHub
Pages can host it for free.

## Scope
- In: a separate GitHub Actions workflow that checks, builds and publishes `dist/` after each merge
  to `main`, or when started by hand; a test that the build works under a subfolder; README steps.
- Out: any change to `src/`, `ci.yml` or the quality configs; a custom domain; previews for pull
  requests; analytics; accounts or syncing data between devices; other hosts.

## Acceptance criteria
- [ ] AC1: Given a production build, then every script and stylesheet address in `index.html` is
  relative and names a file in the build, so the app loads from `/fde_tracking/`.
- [ ] AC2: Given a push to `main`, when `npm run verify` or the build fails, then nothing is published
  and the last published version stays online.
- [ ] AC3: Given a pull request, then the publishing workflow does not run.

## API / interface changes
None. The saved `Topic` shape and the `fde-tracker:v1` key do not change.

## Non-functional
- No new dependencies, secrets or cost. Only the publish job can write to Pages.
- The published site is public. Each visitor's topics stay in their own browser's `localStorage`.
- AC2 and AC3 are properties of the workflow file, checked by reading it and by its first run.
- One-time setup by the repo owner: Settings > Pages > Source: GitHub Actions.

## Design
_Filled in by the `planner` agent (Design stage): data model and type changes, API contract,
validation rules, error cases, and alternatives considered._

## Implementation plan
_Filled in by the `planner` agent (Plan stage): files to touch, ordered steps, AC-to-test map, risks._

## Review notes
_Filled in by the `reviewer` agent: verdict and findings._
