---
id: TASK-007
title: Add a topic feed that a study topic agent can grow
status: in_review        # draft | ready | planned | in_progress | in_review | done
owner: majidraza1228
---

# TASK-007: Add a topic feed that a study topic agent can grow

## Problem
The app's study content is fixed: 12 agent design topics in a TypeScript file. Adding more means a code
change with a full spec each time, so the content goes stale. The user wants an agent that keeps adding
topics to this repo, while they still decide what gets in.

## Scope
- In: a folder of JSON topic files that the app loads at build time; a "New topics" section that adds the
  ones the user does not have; tests that check every topic file; a skill with the agent's instructions;
  a subjects list that steers it; a rule in `AGENTS.md` for pull requests that only add topic files; a
  first batch of topics written by following the skill.
- Out: merging without a human; calling an LLM or any other service from the app; changes to the agent
  design pack or the starter pack; updating topics the user already has; adding topics to a user's list
  without a click; CI workflow changes; any change to the saved `Topic` shape.

## Acceptance criteria
- [x] AC1: Given valid topic files, when the feed is built, then it holds their topics in file name order,
  and each topic's sources are listed at the end of its notes.
- [x] AC2: Given a topic file that is malformed (unknown category, no source, a source that is not https,
  or notes that exceed 2,000 characters once sources are added), then that file is left out and the
  topics in the other files still load.
- [x] AC3: Given the files in `content/topics/`, then each one is valid, is named
  `YYYY-MM-DD-<slug>.json`, and no title repeats another feed, agent design or starter title.
- [x] AC4: Given saved topics and 2 feed topics the user does not have, then the "New topics" section
  lists both titles, and clicking "Add 2 new topics" saves them after the existing topics, which are
  saved exactly as they were.
- [x] AC5: Given the user has some feed topics (same title, ignoring case and surrounding spaces), then
  only the missing ones are listed, counted ("Add 1 new topic") and added.
- [x] AC6: Given the user has every feed topic, then the section shows "You have all the new topics." and
  no button. Given an empty feed, then the section is not shown.
- [x] AC7: Given data saved before this change, then the app loads it unchanged and adds no feed topic
  until the user clicks.

## API / interface changes
- New file format in `content/topics/`, described in the skill and enforced by `FeedFileSchema`.
- New UI region "New topics". No change to the saved `Topic` shape or `STORAGE_KEY`.
- New skill `.claude/skills/add-study-topics/SKILL.md`, also usable by hand as `/add-study-topics`.

## Non-functional
- No new dependencies, no backend, no API key.
- Content-only pull requests need no spec, so `AGENTS.md` says so explicitly. They still need green CI and
  a human merge, and may touch nothing outside `content/topics/`.

## Design
**Data.** Each agent run adds one file, `content/topics/YYYY-MM-DD-<slug>.json`:
`{ "topics": [{ "title", "category", "notes", "sources": ["https://..."] }] }`. One file per run avoids
merge conflicts. JSON keeps content apart from code, so a content run never edits `src/`.

**Contract** (`src/topics/feed.ts`, pure apart from the build-time import):
```ts
export const FeedFileSchema; // strict Zod object, 1 to 5 topics
/** Topics from every valid file, in file name order. Invalid files are skipped. */
export function buildFeed(files: Record<string, unknown>): PackTopic[];
export const TOPIC_FEED: readonly PackTopic[]; // buildFeed over import.meta.glob("../../content/topics/*.json")
```
`missingPackTopics` and `addPack` from TASK-006 are reused as they are.

**UI contract.** `src/ui/NewTopics.tsx`, props `{ missing: readonly PackTopic[]; onAdd: () => void }`: a
`section` labelled by the `h2` "New topics", placed before `StudyPacks`. `App` takes an optional `feed`
prop (default `TOPIC_FEED`), so tests do not depend on content that changes every week.

**Validation and errors.** The app skips a bad file so it can never crash a user. AC3's test fails on the
same file, so CI stops it before it is merged.

**Alternatives rejected.** Appending to `agentDesignPack.ts`: every run would edit code and need a spec.
A GitHub Actions job: needs a paid API key as a secret and a human-owned workflow file.

## Implementation plan
**Files**
- `src/topics/feed.ts`, `src/ui/NewTopics.tsx` (new), `src/App.tsx`, `src/styles.css`.
- `content/topics/*.json`, `content/subjects.md`, `.claude/skills/add-study-topics/SKILL.md` (new).
- `AGENTS.md`, `README.md`, `docs/backlog.md`, `specs/README.md`.
- `test/feed.test.ts`, `test/feed-ui.test.tsx` (new).

**Steps**
1. Tests. 2. `feed.ts`. 3. `NewTopics` and `App`. 4. Skill, rules and docs. 5. First batch by following
the skill. 6. `npm run verify`.

**Test map**
- AC1, AC2, AC3: `feed.test.ts`. AC4, AC5, AC6, AC7: `feed-ui.test.tsx`. Each test starts with its AC id.

**Risks**
- Wrong facts in agent-written notes: every topic needs a source the agent opened, and a human merges.
- Pull requests piling up: the skill stops when an earlier topics pull request is still open.

## Review notes
**Verdict:** APPROVE

Second review. `npm run verify` passes (163 tests, 100% lines, 96.63% branches). The first review asked for
four fixes; all are done, and nothing new is wrong.

**First review's fixes, checked**
1. `content/topics/2026-12-24-memory-teams-recovery.json:16`, permission requests: now "a team of agents at
   Anthropic", with no claim about what the requests were for. The source supports it.
2. Same line, "Do the numbers": the 1.5 and 1.9 figures are gone. It now says 20 agents matched the final
   result of 5 agents in about half the time, as the source does. "Four times the agents gave about twice
   the speed" matches the page's own reading (a factor of about 0.5). The 0 to 1 scale, 14 tests, 0.38 to 0.91 and
   December 2026 also match.
3. `.claude/skills/add-study-topics/SKILL.md:21`: a run with a named subject is exempt from the 2-subject
   rule, so `/add-study-topics agent memory` can be followed.
4. `content/subjects.md:7`: says "up to 3 per run", like the skill.

**Passed**
- AC1, AC2, AC3: `src/topics/feed.ts:10-33`, `test/feed.test.ts:19-57`.
- AC4 to AC7: `src/App.tsx:95-102`, `src/ui/NewTopics.tsx`, `test/feed-ui.test.tsx:41-78`.
- Scope, saved `Topic` shape and `STORAGE_KEY` hold; no gate or existing test was weakened.
- Notes with sources are 1,649 to 1,738 characters. The first review checked the other sourced claims;
  this one re-opened only the scaling-agents page.
- The skill now says what to write in the pull request template's AC and verdict parts.

**Not blocking**
- CI cannot enforce "touches nothing else": `spec-check` in `ci.yml` only looks at `src/**/*.ts(x)`, so a
  content PR that also edits `test/` or `AGENTS.md` passes. The human merging must check the file list.
- AC7's test (`test/feed-ui.test.tsx:74`) checks storage only, not that the old topic is shown.
