---
id: TASK-002
title: Spaced-repetition reviews and a "Due today" queue
status: in_review      # draft | ready | planned | in_progress | in_review | done
owner: majidraza1228
---

# TASK-002: Spaced-repetition reviews and a "Due today" queue

## Problem
Topics can be listed and edited, but nothing tells the user what to study today. Reviewing the same
strong topics while weak ones fade wastes prep time. The user needs to rate each review and have the
app schedule the next one, sooner for weak topics and later for strong ones, and show what is due.

## Scope
- In: a review action on every topic with four ratings; scheduling the next review date from the
  rating; a "Due today" section listing due topics; storing review history fields; loading data
  saved before this ticket.
- Out: reminders or notifications; calendars; per-user tuning of intervals; review history charts;
  full SM-2/FSRS algorithms; filters and progress summary (TASK-003); changing how topics are added.

## Acceptance criteria
- [x] AC1: Given a topic, when the user presses its "Review <title>" button and picks a rating
  ("Again", "Hard", "Good" or "Easy"), then the topic is saved with `lastReviewedAt` = clock time,
  `reviewCount` + 1, and `nextReviewOn` = today (UTC date of the clock) + the new interval in days.
- [x] AC2: The new interval (`intervalDays`) follows this table, where `prev` is the previous
  interval (0 for a never-reviewed topic), capped at 180 days:
  Again -> 1; Hard -> max(1, round(prev * 1.2)); Good -> prev = 0 ? 3 : max(prev + 1, round(prev * 2.5));
  Easy -> prev = 0 ? 7 : max(prev + 1, round(prev * 4)). (Unit-testable on the pure function.)
- [x] AC3: Given a review, then confidence becomes Again 1, Hard 2, Good 4, Easy 5, and status
  becomes `learning` for Again/Hard; for Good/Easy a `todo` topic becomes `learning`, and a topic
  becomes `confident` when the rating is Easy and its new interval is at least 21 days.
- [x] AC4: Given topics whose `nextReviewOn` is on or before today, when the app loads, then a
  section headed "Due today" lists exactly those topics, most overdue first (ties by title), with
  the text "<n> due" (e.g. "2 due"). Topics never reviewed or due later are not listed there.
- [x] AC5: Given no due topics, then the "Due today" section shows "Nothing due today."
- [x] AC6: Given a topic due today, when the user reviews it with "Good", then it leaves the
  "Due today" list without reloading, and each topic in the main list shows "Next review: <date>"
  (or "Not reviewed yet" when never reviewed).
- [x] AC7: Given data saved by TASK-001 (no review fields), when the app loads, then topics load with
  `reviewCount` 0, `intervalDays` 0, `lastReviewedAt` null and `nextReviewOn` null, and nothing is due.
- [x] AC8: Given saved data with an invalid `nextReviewOn` (not `YYYY-MM-DD`), when the app loads,
  then it falls back to an empty list without crashing (existing corrupt-data rule).

## API / interface changes
- `Topic` gains `reviewCount` (int >= 0), `intervalDays` (int 0..180), `lastReviewedAt`
  (ISO datetime or null), `nextReviewOn` (`YYYY-MM-DD` or null). All defaulted; not breaking (AC7).
- New pure functions in `src/topics/store.ts` (names final in Design): schedule a review, list due topics.
- UI labels: per-topic button "Review <title>" opening a group named "Rate <title>" with buttons
  "Again", "Hard", "Good", "Easy"; a region/section with heading "Due today".

## Non-functional
- No new runtime dependencies. Date math in UTC on calendar dates, so results do not depend on the
  machine's time zone. "Today" comes only from the injected clock.

## Design

### Data / type changes (`src/topics/schema.ts`)
- New constant `MAX_INTERVAL_DAYS = 180`.
- New `RATINGS = ["Again", "Hard", "Good", "Easy"] as const`, `RatingSchema = z.enum(RATINGS)`,
  `type Rating = z.infer<typeof RatingSchema>`.
- `TopicSchema` object gains four additive fields, each with a Zod default (no migration, `STORAGE_KEY`
  stays `fde-tracker:v1`; see the storage-migration skill):
  - `reviewCount: z.number().int().min(0).default(0)`
  - `intervalDays: z.number().int().min(0).max(MAX_INTERVAL_DAYS).default(0)`
  - `lastReviewedAt: z.iso.datetime().nullable().default(null)`
  - `nextReviewOn: z.iso.date().nullable().default(null)` (`YYYY-MM-DD`)
  The existing `.transform` for `updatedAt` stays as is. `Topic` (z.output) now has all four as
  required, non-optional properties, so every place that builds a `Topic` literal must set them.
- An invalid value in any of these fields fails `TopicListSchema`, so `loadSavedTopics` returns `[]`
  (existing corrupt-data rule, AC8). No change to `storage.ts`.

### Pure functions (`src/topics/store.ts`)
All take `nowIso: string` (from `now().toISOString()`, always UTC `Z`), like the existing functions.
```ts
export function nextInterval(prev: number, rating: Rating): number;
export function todayUtc(nowIso: string): string;                 // nowIso.slice(0, 10)
export function addDays(day: string, days: number): string;       // "YYYY-MM-DD" + n days, UTC
export function reviewTopic(topics: readonly Topic[], id: string, rating: Rating, nowIso: string): Topic[];
export function dueTopics(topics: readonly Topic[], nowIso: string): Topic[];
```
- `nextInterval` (AC2), result always `Math.min(MAX_INTERVAL_DAYS, raw)` with `Math.round`:
  - Again -> 1
  - Hard -> `max(1, round(prev * 1.2))`
  - Good -> `prev === 0 ? 3 : max(prev + 1, round(prev * 2.5))`
  - Easy -> `prev === 0 ? 7 : max(prev + 1, round(prev * 4))`
  Examples the tests must pin: Good 0->3, 1->3, 3->8, 8->20; Easy 0->7, 7->28; Hard 0->1, 5->6, 2->2;
  Again 30->1; Good 100->180 (cap); Easy 180->180.
- `addDays`: parse with `Date.UTC(y, m - 1, d + days)` and format with
  `new Date(ms).toISOString().slice(0, 10)`. Constructing a `Date` from a computed epoch value does not
  read the wall clock, so it is allowed; `new Date()` with no argument and `Date.now()` stay forbidden.
  Must roll over months/years (`addDays("2026-12-30", 3) === "2027-01-02"`).
- `reviewTopic` (AC1, AC3): returns a new array; the topic with `id` becomes
  `{ ...t, intervalDays: n, reviewCount: t.reviewCount + 1, lastReviewedAt: nowIso,
  nextReviewOn: addDays(todayUtc(nowIso), n), confidence, status, updatedAt: nowIso }` where
  `n = nextInterval(t.intervalDays, rating)`. A review is an edit, so `updatedAt` is also set to
  `nowIso`. Unknown id -> unchanged copy (no error, same as `deleteTopic`). Input not mutated.
  - confidence: Again 1, Hard 2, Good 4, Easy 5.
  - status, evaluated in this order: Easy and `n >= 21` -> `confident`; Again or Hard -> `learning`;
    Good/Easy on a `todo` topic -> `learning`; otherwise unchanged (a `learning` or `confident` topic
    rated Good keeps its status).
- `dueTopics` (AC4, AC5, AC7): topics with `nextReviewOn !== null && nextReviewOn <= todayUtc(nowIso)`
  (string compare is valid for `YYYY-MM-DD`), sorted by `nextReviewOn` ascending (most overdue first),
  ties by `a.title.localeCompare(b.title, "en")`. Returns a new array.
- `addTopic` and `createStarterTopics` set `reviewCount: 0, intervalDays: 0, lastReviewedAt: null,
  nextReviewOn: null`. `updateTopic` is unchanged (it spreads `TopicEdit` over the topic, so review
  fields survive an edit).

### UI contract
- `App.tsx`: computes `const due = dueTopics(topics, now().toISOString())` on each render and renders
  `<DueToday topics={due} />` between `<AddTopicForm>` and the topic list (always rendered, also when
  there are no topics). New handler `onReview(id, rating)` ->
  `commit({ ok: true, topics: reviewTopic(topics, id, rating, now().toISOString()) })`, passed to
  `TopicList` as `onReview`. Because the list comes from state, a reviewed topic leaves "Due today"
  without reload (AC6).
- New `src/ui/DueToday.tsx`, props `{ topics: readonly Topic[] }`:
  `<section aria-labelledby="due-today-heading">` (role `region`, name "Due today") containing
  `<h2 id="due-today-heading">Due today</h2>`, then:
  - n > 0: `<p>{n} due</p>` and `<ul aria-label="Due topics">` with one `<li>` per topic showing its title.
    Display only: no buttons in this list (duplicate "Review <title>" names would break role queries).
  - n === 0: `<p>Nothing due today.</p>` and no count, no list.
  Do NOT use `role="status"` here: the app already has one for "No topics yet." and tests use
  `getByRole("status")`.
- `TopicList.tsx`: new prop `onReview: (id: string, rating: Rating) => void`. Each non-editing topic:
  - shows text `Next review: <nextReviewOn>` (raw `YYYY-MM-DD`, no locale formatting) or
    `Not reviewed yet` when `nextReviewOn === null`;
  - a button with visible text "Review" and `aria-label={`Review ${t.title}`}` that toggles a
    `reviewingId` state;
  - when open, `<div role="group" aria-label={`Rate ${t.title}`}>` with four buttons whose names are
    exactly "Again", "Hard", "Good", "Easy" (from `RATINGS`). Clicking one calls `onReview(t.id, r)` and
    closes the group.

### Validation and errors
- Ratings only come from `RATINGS` buttons, so `reviewTopic` has no error path. Saved data is validated
  by the schema on load; anything invalid (e.g. `nextReviewOn: "05/01/2026"`, `intervalDays: 181`,
  negative `reviewCount`) yields an empty list, never a crash.

### Alternative rejected
- Bumping `STORAGE_KEY` to `fde-tracker:v2` with an explicit migration in `storage.ts`. Rejected: all
  four fields are additive with obvious defaults, so Zod `.default(...)` loads TASK-001 data unchanged
  (AC7) with less code and no risk of stranding data under the old key. Also rejected: storing only
  `nextReviewOn` and deriving the interval from `lastReviewedAt` - fragile when reviews happen early/late.

No new runtime dependencies.

## Implementation plan

### Files
- `src/topics/schema.ts`: add `MAX_INTERVAL_DAYS`, `RATINGS`/`RatingSchema`/`Rating`, four defaulted fields.
- `src/topics/store.ts`: add `nextInterval`, `todayUtc`, `addDays`, `reviewTopic`, `dueTopics`; set
  review defaults in `addTopic` and `createStarterTopics`.
- `src/ui/DueToday.tsx` (new): "Due today" region.
- `src/ui/TopicList.tsx`: "Next review" text, "Review <title>" button, "Rate <title>" group, `onReview` prop.
- `src/App.tsx`: compute due list, wire `onReview`, render `DueToday`.
- `test/helpers.ts`: export `NO_REVIEW` fixture constant (see Risks / fixtures).
- `test/review.test.ts` (new): unit tests for the store functions and loading (AC1-AC5, AC7, AC8).
- `test/review-ui.test.tsx` (new): UI tests through `<App>` (AC1, AC4-AC7).
- `test/store.test.ts`, `test/topics.test.tsx`, `test/app-shell.test.tsx`: add the new fields to fixtures
  and expected shapes so they typecheck and pass.

### Steps
1. Test-writer: add to `test/helpers.ts`
   `export const NO_REVIEW = { reviewCount: 0, intervalDays: 0, lastReviewedAt: null, nextReviewOn: null } as const;`
2. Test-writer: update existing fixtures (exact edits listed under Risks / fixtures). These tests then
   fail at runtime (or typecheck) until step 6-7 land, which is expected for the red stage.
3. Test-writer: write `test/review.test.ts` and `test/review-ui.test.tsx` per the Test map, importing
   the names from Design (they will fail to compile/run until the builder adds them).
4. Builder: schema changes in `src/topics/schema.ts`.
5. Builder: `addTopic` / `createStarterTopics` defaults in `store.ts` (typecheck goes green).
6. Builder: `nextInterval`, `todayUtc`, `addDays`, `reviewTopic`, `dueTopics` in `store.ts`.
7. Builder: `src/ui/DueToday.tsx`.
8. Builder: `TopicList.tsx` review button, rating group, next-review text, `onReview` prop.
9. Builder: wire `App.tsx` (`dueTopics`, `onReview`, render `DueToday`).
10. Builder: `npm run verify` green (coverage includes the new branches: cap, unknown id, status order).

### Test map
Unit (`test/review.test.ts`, clock `NOW = "2026-01-05T09:00:00.000Z"`):
- AC1: `it("AC1: reviewTopic sets lastReviewedAt, increments reviewCount and schedules nextReviewOn")`
  (todo topic + Good -> intervalDays 3, nextReviewOn "2026-01-08", reviewCount 1, lastReviewedAt NOW,
  updatedAt NOW; exact `toEqual`; other topics and input untouched),
  `it("AC1: addDays rolls over month and year boundaries")`,
  `it("AC1: todayUtc uses the UTC date of the clock")` (e.g. "2026-01-05T23:30:00.000Z" -> "2026-01-05"),
  `it("AC1: reviewTopic with an unknown id returns the topics unchanged")`.
- AC2: `it.each(...)("AC2: nextInterval(%i, %s) is %i")` covering every example in Design incl. the 180 cap.
- AC3: `it("AC3: review sets confidence 1/2/4/5 for Again/Hard/Good/Easy")`,
  `it("AC3: Again and Hard set status learning")`, `it("AC3: Good on a todo topic sets learning")`,
  `it("AC3: Easy with a new interval of at least 21 days sets confident")` (prev 7 -> 28),
  `it("AC3: Easy below 21 days does not set confident")` (todo prev 0 -> 7 -> learning),
  `it("AC3: Good keeps a confident topic confident")`.
- AC4: `it("AC4: dueTopics returns topics due on or before today, most overdue first, ties by title")`
  (includes a due-tomorrow and a never-reviewed topic that are excluded).
- AC5: `it("AC5: dueTopics is empty when nothing is due")`.
- AC7: `it("AC7: loads TASK-001 data with review defaults and nothing due")` (JSON fixture with
  status/confidence/notes/createdAt/updatedAt and no review fields; `loadTopics` `toEqual` with
  `NO_REVIEW`; `dueTopics(..., NOW)` is `[]`).
- AC8: `it.each(["2026/01/05", "05-01-2026", "tomorrow"])("AC8: invalid nextReviewOn %s loads as an empty list")`.
UI (`test/review-ui.test.tsx`, `fixedClock()` at 2026-01-05T09:00Z):
- AC1: `it("AC1: rating a topic via Review <title> and Rate <title> saves the review")` (click
  "Review Alpha", then "Easy" in group "Rate Alpha"; `loadTopics` shows intervalDays 7,
  nextReviewOn "2026-01-12", reviewCount 1, lastReviewedAt clock ISO, status learning, confidence 5).
- AC4: `it("AC4: Due today lists due topics most overdue first with a count")` (region "Due today",
  list "Due topics" items in order, text "2 due").
- AC5: `it("AC5: Due today shows Nothing due today. when nothing is due")`.
- AC6: `it("AC6: reviewing a due topic with Good removes it from Due today and shows its next review")`
  (seed `nextReviewOn "2026-01-05", intervalDays 3`; after Good -> "Nothing due today." and the topic
  shows "Next review: 2026-01-13"), `it("AC6: never-reviewed topics show Not reviewed yet")`.
- AC7: `it("AC7: TASK-001 data loads with nothing due")` (UI shows "Nothing due today." and "Not reviewed yet").

### Risks
- Fixtures (required for typecheck; test-writer does this in step 2, importing `NO_REVIEW` from `./helpers`):
  - `test/store.test.ts`: spread `...NO_REVIEW` into `base` (so `other` inherits it); in the AC3
    `addTopic` expectation add `...NO_REVIEW` to the new topic; in "AC8: fills defaults for
    scaffold-shape topics" add `...NO_REVIEW` to the expected object.
  - `test/topics.test.tsx`: spread `...NO_REVIEW` into the `full()` return; add `...NO_REVIEW` to the
    expected objects in "AC8: loads scaffold-shape topics...", "AC3: adds a topic..." and "AC5: edits
    all fields..." (the first element; `full("b", ...)` already has them).
  - `test/app-shell.test.tsx`: add `...NO_REVIEW` to `topic` (the saved full topic, needed for
    `saveTopics` typecheck and round-trip) and to the expected object in "fills defaults when loading a
    scaffold-shape topic". Leave `scaffoldTopic` itself without review fields: it is the old-data fixture.
  - Do not rename or delete existing tests; only extend fixtures/expectations. `toMatchObject` in the
    starter-pack AC1 test needs no change.
- `role="status"` must not be reused in `DueToday` (breaks existing `getByRole("status")` tests).
- Duplicate accessible names: rating buttons exist only inside the open "Rate <title>" group; the due
  list has no buttons. Tests must query rating buttons `within` the group.
- Time zone: use only `Date.UTC`/`toISOString`; never `getDate()`/`setDate()` (local time). `todayUtc`
  must slice the ISO string, not use local getters.
- Status precedence: check Easy-and->=21 before the todo->learning rule, or a `todo` topic with a large
  saved interval would wrongly become `learning`.
- `Math.round` on `prev * 1.2` never lands on .5 for integers; `prev * 2.5` does for odd prev (rounds up,
  e.g. 3 -> 8). Tests pin this.
- Cap applies after the `max(prev + 1, ...)` step, so Good/Easy at 180 stay 180 (not 181, which would
  also fail schema validation on next load).
- `updatedAt` is set on review (Design decision); expected shapes in tests must include it.

## Review notes
**Verdict:** APPROVE

Reviewed the uncommitted diff on `feat/task-002-spaced-review` (on top of TASK-001 commit 0313088).
`npm run verify` was run by the reviewer: secret scan, lint, typecheck, 112/112 tests, coverage
(99.32% stmts / 94.25% branches) and build all pass. The test suite also passes with
`TZ=Pacific/Kiritimati` (UTC+14) and `TZ=Pacific/Pago_Pago` (UTC-11).

Findings (all pass):
- AC1: `reviewTopic` in `src/topics/store.ts:127-142` sets `lastReviewedAt`, `reviewCount + 1`,
  `nextReviewOn = addDays(todayUtc(nowIso), n)`, `updatedAt`. Tests: `test/review.test.ts:29-73`
  (exact `toEqual`, input not mutated, unknown id, month/year/leap rollover, second review),
  `test/review-ui.test.tsx:34-60` (Review Alpha -> group Rate Alpha -> Easy, persisted via `loadTopics`).
- AC2: `nextInterval` in `store.ts:90-107` matches the table exactly. The 180 cap is applied after the
  `max(prev + 1, ...)` step. Every example from Design, plus Good 180->180, is pinned in `test/review.test.ts:76-93`.
- AC3: `statusAfterReview` (`store.ts:120-125`) checks Easy with `n >= 21` first, as the Risks section
  requires. Confidence map is at `store.ts:118`. Tests are at `test/review.test.ts:96-138`, including a todo
  topic with saved interval 7 rated Easy -> confident.
- AC4/AC5: `dueTopics` (`store.ts:144-152`) and `src/ui/DueToday.tsx:3-21` (region via
  `aria-labelledby`, "<n> due", list "Due topics", no buttons, no `role="status"`). Tests are at
  `test/review.test.ts:141-161` and `test/review-ui.test.tsx:62-89`, including the empty list.
- AC6: the reviewed topic leaves "Due today" without a reload because `due` is derived from state
  (`src/App.tsx:55-58`). "Next review:" / "Not reviewed yet" are at `src/ui/TopicList.tsx:39-41`. Tests are at
  `test/review-ui.test.tsx:91-105`.
- AC7: the four additive fields are Zod-defaulted (`src/topics/schema.ts:39-42`). There is no `STORAGE_KEY`
  bump and no change to `storage.ts`, which follows the storage-migration skill. Tests load a TASK-001
  fixture with `toEqual` (`test/review.test.ts:164-179`, `test/review-ui.test.tsx:107-111`).
- AC8: invalid `nextReviewOn`, `intervalDays: 181` and `reviewCount: -1` each load as `[]`
  (`test/review.test.ts:181-191`).
- UTC and the clock rule: `todayUtc` slices the ISO string (`store.ts:109-111`). `addDays` uses
  `Date.UTC` plus `toISOString` (`store.ts:113-116`) and no local getters. `new Date(epoch)` does not read
  the wall clock, which is the decision documented in Design. The only `new Date()` with no argument is
  still `src/clock.ts:4`. "Today" comes from the injected clock (`App.tsx:56-58`).
- Planner decisions: the review sets `updatedAt` (`store.ts:139`), and the tests assert it. `updateTopic`
  is unchanged, so review fields survive an edit (asserted in the existing edit test through `NO_REVIEW`).
- Changes to existing tests only add `...NO_REVIEW` to fixtures and expected shapes. No tests were renamed or
  removed, assertions were not loosened, and `scaffoldTopic` keeps the old-data shape. No
  `.skip`/`.only`/`.todo` was added.
- Gates: tsconfig, eslint, vite/vitest configs, hooks, scripts and the lockfile are not in the diff. No new
  dependencies.
- Scope: nothing from the Out list was built (no reminders, charts, tuning, filters or SM-2). `styles.css` and
  the `specs/README.md` index row are supporting changes only.
- Accessibility: the review button's visible text "Review" is the start of its name "Review <title>"
  (label-in-name). It has `aria-expanded`. The rating group is `role="group"` named "Rate <title>" and
  contains buttons with text names.

Non-blocking notes (no action required):
- `store.ts:150`: the `?? ""` fallbacks in the `dueTopics` sort are unreachable after the null filter.
  This is the single uncovered branch. It could be removed later with a non-null narrowing filter.
- The AC2 tests do not pin a Hard cap case (e.g. 180 -> 180). The cap code path is shared and already
  covered, so this is optional to add.
