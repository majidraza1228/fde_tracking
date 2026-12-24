---
id: TASK-006
title: Add an AI agent system design study pack
status: in_review        # draft | ready | planned | in_progress | in_review | done
owner: majidraza1228
---

# TASK-006: Add an AI agent system design study pack

## Problem
The starter topics are titles only, so a user preparing for an AI agent system design round has nothing
to study inside the app. The starter pack also loads only on first run, so anyone who already has saved
topics would never see content added to it. They need study notes on agent design that they can add to
their existing list without losing anything.

## Scope
- In: a static pack of 12 agent system design topics with study notes; a "Study packs" section with a
  button that adds the pack topics the user does not have yet; long notes collapsed in the topic list.
- Out: changes to the first-run starter pack; updating or overwriting topics the user already has;
  tracking which pack a topic came from; more than one pack; Markdown rendering or clickable links in
  notes; import and export (TASK-004); any change to the saved `Topic` shape.

## Acceptance criteria
- [x] AC1: Given the pack, then it has 12 topics with unique titles that all start with "Agent design: ",
  and every topic is valid under `TopicSchema` with notes that are not empty and at most 2,000 characters.
- [x] AC2: Given saved topics, when the user clicks "Add 12 AI agent design topics" in the "Study packs"
  section, then the 12 topics are added after the existing ones with their notes, status `todo`,
  confidence 0 and no review date, and are saved to storage.
- [x] AC3: Given existing topics with notes, ratings and review dates, when the pack is added, then every
  existing topic is saved exactly as it was.
- [x] AC4: Given the user already has some pack topics (same title, ignoring case and surrounding
  spaces), then the button counts and adds only the missing ones, and never changes the ones they have.
- [x] AC5: Given the user has every pack topic, then the button is replaced by the text "All 12 AI agent
  design topics are in your list."; if one is deleted, the button "Add 1 AI agent design topic" appears.
- [x] AC6: Given a topic whose notes are longer than 300 characters, then the list shows them collapsed
  under "Show notes" until the user opens them; shorter notes are shown in full as before.
- [x] AC7: Given data saved before this change, or a first run, then the app loads as before and no pack
  topic is added until the user clicks the button.

## API / interface changes
- New pure functions in `src/topics/store.ts`; no change to the saved `Topic` shape or `STORAGE_KEY`.
- New UI: region "Study packs" with one button; a "Show notes" disclosure for long notes.

## Non-functional
- No new dependencies, no backend. The notes are static text and add about 20 KB to the build.
- Backward compatible: no persisted data changes.
- Facts in the notes that can change (protocol versions, published figures) name their source.

## Design
**Data.** `src/topics/agentDesignPack.ts` exports `AGENT_DESIGN_PACK: readonly PackTopic[]`. Concept
topics use the category "LLMs and agents" and practice problems use "System design". The shared title
prefix lets the existing "Search topics" box find the whole pack.

`src/topics/schema.ts`: `export const LONG_NOTES = 300`.

**Store contract** (`src/topics/store.ts`, pure):
```ts
export interface PackTopic { title: string; category: Category; notes: string }
/** Pack topics whose title is not in `topics`, ignoring case and surrounding spaces, in pack order. */
export function missingPackTopics(topics: readonly Topic[], pack: readonly PackTopic[]): PackTopic[];
/** Appends the missing pack topics. Existing topics keep their identity and order. */
export function addPack(topics: readonly Topic[], pack: readonly PackTopic[], nowIso: string, newId: () => string): Topic[];
```
A private `blankTopic` helper replaces the default-field literal now repeated in `addTopic` and
`createStarterTopics`. Their behaviour does not change.

**UI contract.**
- `src/ui/StudyPacks.tsx`, props `{ missing: number; total: number; onAdd: () => void }`: a `section`
  labelled by the `h2` "Study packs", placed between `ProgressSummary` and `TopicFilters`.
  `missing > 0`: a button "Add <missing> AI agent design topics" ("topic" when it is 1).
  `missing === 0`: a paragraph with the AC5 text and no role, so `role="status"` stays unique.
- `TopicList`: when `t.notes.length > LONG_NOTES`, wrap the existing `.notes` paragraph in
  `<details><summary>Show notes</summary>`, closed by default. Otherwise render as today.

**Validation and errors.** Nothing here takes user input. A renamed pack topic counts as missing, so a
later click adds a fresh copy and leaves the renamed one alone.

**Alternatives rejected.** Extending `STARTER_TOPICS` would not reach users with saved data. Adding the
pack automatically on load would change people's lists without asking and bring back deleted topics.

## Implementation plan
**Files**
- `src/topics/agentDesignPack.ts` (new): the 12 topics.
- `src/topics/schema.ts`: `LONG_NOTES`.
- `src/topics/store.ts`: `PackTopic`, `missingPackTopics`, `addPack`, private `blankTopic`.
- `src/ui/StudyPacks.tsx` (new), `src/ui/TopicList.tsx`, `src/App.tsx`, `src/styles.css`: UI.
- `test/pack.test.ts`, `test/pack-ui.test.tsx` (new): tests.

**Steps**
1. schema: add `LONG_NOTES`. 2. store: add the functions. 3. Add the pack data.
4. UI: `StudyPacks`, then the notes disclosure, then wire up `App`. 5. Run `npm run verify`.

**Test map**
- AC1: `pack.test.ts` "AC1: the pack has 12 valid topics with unique prefixed titles and notes".
- AC2: `pack-ui.test.tsx` "AC2: adds and saves the pack after existing topics".
- AC3: `pack.test.ts` "AC3: addPack leaves existing topics untouched"; UI "AC3: existing progress is saved unchanged".
- AC4: `pack.test.ts` "AC4: matches titles ignoring case and spaces"; UI "AC4: counts and adds only missing topics".
- AC5: UI "AC5: shows the all-added text, and the button again after a delete".
- AC6: UI "AC6: long notes are collapsed until opened" and "AC6: notes at the limit are shown in full".
- AC7: UI "AC7: a first run and old saved data load without pack topics".

**Risks**
- Existing tests use an unscoped `getByRole("status")`; do not add another status element.
- Overwriting: the pack must only append, never replace a topic with the same title.

## Review notes
**Verdict:** APPROVE

`npm run verify` re-run by the reviewer: passed. 11 files, 148 tests, 100% lines, 96.29% branches; secret
scan, lint, typecheck and build clean.

**Acceptance criteria: all implemented and tested**
- AC1: `src/topics/agentDesignPack.ts:7`; `test/pack.test.ts:34`. Longest notes are 1,519 characters.
- AC2: `src/topics/store.ts` `addPack`, `src/App.tsx:69`; `test/pack-ui.test.tsx:40`, `test/pack.test.ts:47`.
- AC3: `addPack` appends only; `test/pack.test.ts:54`, `test/pack-ui.test.tsx:58`.
- AC4: `missingPackTopics`; `test/pack.test.ts:62`, `test/pack-ui.test.tsx:64`.
- AC5: `src/ui/StudyPacks.tsx:12`; `test/pack-ui.test.tsx:74`.
- AC6: `src/ui/TopicList.tsx:42`; `test/pack-ui.test.tsx:85` and `:93`.
- AC7: pack is added only from the button; `test/pack-ui.test.tsx:100` and `:106`.

**Scope and compatibility.** Nothing from "Out" was built. No change to `TopicSchema`, `STORAGE_KEY`,
dependencies, existing tests or quality configs. The `blankTopic` refactor keeps the same defaults.

**Study notes.** Arithmetic is right (45 minutes, 0.95^10 = 60%, 0.75^3 = 42%). Checked against
Anthropic's pages: 4x and 15x tokens, 20 to 50 tasks, 42%. The MCP claims match the MCP blog post for
2026-07-28, and the OWASP list matches a secondary source. The two cited pages at
modelcontextprotocol.io and genai.owasp.org were blocked from the review environment, so those links
were not opened.

**Findings: none blocking**
- [nit] `src/topics/agentDesignPack.ts:301`: the refund checks are per order. Many small refunds could each
  stay under the limit; add a total limit per customer and period.
- [nit] `src/topics/agentDesignPack.ts:340`: "no way to send data out" is easy to misjudge. Links and
  images in a rendered answer can also leak data; worth a few words.
- [nit] `src/ui/TopicList.tsx:44`: with the pack added there are 12 identical "Show notes" controls, so a
  screen reader user cannot tell them apart out of context. "Delete" and "Review" include the title. The
  spec fixes this text, so treat it as a follow-up.

**After the review:** the author applied the two study-note wording findings (refund total per customer,
leaks through links and images). Text only; the reviewer did not re-review them. `npm run verify` was run again.
