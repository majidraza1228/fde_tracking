---
id: TASK-003
title: Filter, search and progress summary by category
status: in_review        # draft | ready | planned | in_progress | in_review | done
owner: majidraza1228
---

# TASK-003: Filter, search and progress summary by category

## Problem
With dozens of topics across seven categories, the list is hard to scan, and the user cannot see at a
glance which FDE areas are weak. They need to narrow the list by category, status and text, and a
summary of progress per category before an interview or a customer engagement.

## Scope
- In: category filter, status filter, text search over title and notes, combined with AND; an empty
  result message; a progress summary per category and overall.
- Out: saving filter choices across reloads; sorting options; charts; filtering the "Due today"
  section (it always shows every due topic); URL query parameters; tags.

## Acceptance criteria
- [x] AC1: Given topics in several categories, when the user picks a category in the "Filter by
  category" select (default "All categories"), then the topic list shows only topics in that category.
- [x] AC2: Given topics with different statuses, when the user picks a status in the "Filter by
  status" select (default "All statuses"), then only topics with that status are shown.
- [x] AC3: Given topics, when the user types in the "Search topics" box, then only topics whose title
  or notes contain the text, ignoring case and surrounding spaces, are shown.
- [x] AC4: Given a category, status and search text together, then only topics matching all three
  are shown, and the text "Showing <n> of <total> topics" reflects the filtered count.
- [x] AC5: Given filters that match nothing (with at least one saved topic), then the list area
  shows "No topics match your filters." and the "Clear filters" button resets all three controls
  to their defaults and shows every topic again.
- [x] AC6: Given topics, then a "Progress" section has a table with one row per category in
  `CATEGORIES` order, columns "Category", "Topics", "Confident", "Avg confidence" (one decimal,
  "-" when the category has no topics), and an overall line "<c> of <n> topics confident (<p>%)"
  with p rounded to a whole number (0% when there are no topics).
- [x] AC7: Given the filters are set, when a topic is added, edited, reviewed or deleted, then the
  filters stay as they were and the progress summary updates immediately; the summary always counts
  all topics, never only the filtered ones.
- [x] AC8: Given filters are set and the page is reloaded (App re-rendered with the same storage),
  then filters are back to their defaults and saved topics are unchanged (filters are never saved).

## API / interface changes
- Pure functions in `src/topics/store.ts` (names final in Design): filter topics by criteria, and
  compute the progress summary. No change to the saved `Topic` shape and no storage changes.
- UI labels: selects "Filter by category" and "Filter by status", search box "Search topics", button
  "Clear filters", a section with heading "Progress".

## Non-functional
- No new runtime dependencies. Filtering is in memory; fine for hundreds of topics.
- Backward compatible: no persisted data changes.

## Design

### Data / type changes
The saved `Topic` shape, `TopicSchema`, `STORAGE_KEY` and `storage.ts` stay the same. Only new types
for data that is never saved are added.

`src/topics/schema.ts` (new exports, nothing changes in the existing ones):
```ts
export const ALL = "all" as const;
export const CategoryFilterSchema = z.union([z.literal(ALL), CategorySchema]);
export type CategoryFilter = z.infer<typeof CategoryFilterSchema>;   // "all" | Category
export const StatusFilterSchema = z.union([z.literal(ALL), StatusSchema]);
export type StatusFilter = z.infer<typeof StatusFilterSchema>;       // "all" | Status
```

### Store contract (`src/topics/store.ts`, pure functions, no React)
```ts
export interface TopicFilter { category: CategoryFilter; status: StatusFilter; query: string }
export const DEFAULT_FILTER: TopicFilter = { category: "all", status: "all", query: "" };

/** Keeps the topics that match every criterion, in input order. Does not mutate the input. */
export function filterTopics(topics: readonly Topic[], filter: TopicFilter): Topic[];

export interface CategoryProgress {
  category: Category;
  total: number;              // topics in this category
  confident: number;          // topics in this category with status === "confident"
  avgConfidence: number | null; // mean of `confidence`, null when total === 0
}
export interface ProgressSummary {
  rows: CategoryProgress[];   // exactly one per CATEGORIES entry, in CATEGORIES order
  total: number;              // all topics
  confident: number;          // all topics with status === "confident"
  percentConfident: number;   // Math.round(100 * confident / total); 0 when total === 0
}
export function progressSummary(topics: readonly Topic[]): ProgressSummary;

/** "-" for null, otherwise one decimal place: avg.toFixed(1) (e.g. 0 -> "0.0", 3.5 -> "3.5"). */
export function formatAvgConfidence(avg: number | null): string;
```
Matching rules for `filterTopics`:
- `category`: `"all"` matches every topic; otherwise `t.category === filter.category`.
- `status`: `"all"` matches every topic; otherwise `t.status === filter.status`.
- `query`: `q = filter.query.trim().toLowerCase()`. If `q === ""` it matches every topic; otherwise
  matches when `t.title.toLowerCase().includes(q) || t.notes.toLowerCase().includes(q)`. Plain
  substring match, no regex, so characters like `.` or `(` are literal.
- The three are combined with AND.
- "Confident" always means `status === "confident"`. It does not mean a high `confidence` number.

### UI contract
`App.tsx` keeps `const [filter, setFilter] = useState<TopicFilter>(DEFAULT_FILTER)`. It is never
written to storage, so a re-render with the same storage starts from the defaults (AC8). App works out
`visible = filterTopics(topics, filter)` and `summary = progressSummary(topics)`. The summary always
uses all topics, never `visible`.

Render order inside `<main>`: header, `AddTopicForm`, `DueToday` (unchanged, still gets
`dueTopics(topics, ...)` and is never filtered), `ProgressSummary`, `TopicFilters`, then the list area.

`src/ui/TopicFilters.tsx` (new), props
`{ filter: TopicFilter; onChange: (f: TopicFilter) => void; shown: number; total: number }`:
- `<label>Filter by category <select>`: role `combobox`, name "Filter by category". First option
  text "All categories" (value `"all"`), then one option per `CATEGORIES` entry (text = value). Parse
  changes with `CategoryFilterSchema.parse`.
- `<label>Filter by status <select>`: role `combobox`, name "Filter by status". First option text
  "All statuses" (value `"all"`), then `STATUSES` (`todo`, `learning`, `confident`; text = value).
  Parse changes with `StatusFilterSchema.parse`.
- `<label>Search topics <input type="search">`: role **`searchbox`** (not `textbox`), name
  "Search topics". It is controlled by `filter.query`, and the raw text is stored as typed (trimming
  happens only inside `filterTopics`).
- `<button type="button">Clear filters</button>` is always rendered. It calls
  `onChange(DEFAULT_FILTER)`.
- `<p className="filter-count">Showing {shown} of {total} topics</p>`: plain text with **no
  role**. The word is always "topics", even for 1.
- The controls are not wrapped in a `<form>`, so there is no new `form` role and Enter does not submit.

List area in `App.tsx`, checked in this order:
1. `topics.length === 0`: the existing `<p role="status">No topics yet.</p>` (unchanged).
2. `visible.length === 0`: `<p className="no-match">No topics match your filters.</p>` (no role).
   The `<ul aria-label="Topics">` is not rendered.
3. Otherwise: `<TopicList topics={visible} ... />` (TopicList itself is unchanged).

`src/ui/ProgressSummary.tsx` (new), props `{ summary: ProgressSummary }`:
- `<section aria-labelledby="progress-heading">` with `<h2 id="progress-heading">Progress</h2>`.
  Its role is `region` and its name is "Progress".
- `<table>` with `<thead>` holding one row of `<th scope="col">` cells: "Category", "Topics",
  "Confident", "Avg confidence". `<tbody>` holds 7 rows in `CATEGORIES` order. Each row is
  `<th scope="row">{category}</th><td>{total}</td><td>{confident}</td><td>{formatAvgConfidence(avg)}</td>`.
  So `getAllByRole("row")` inside the region returns 8 rows (1 header + 7).
- `<p className="progress-overall">{confident} of {total} topics confident ({percentConfident}%)</p>`,
  e.g. "3 of 14 topics confident (21%)" and "0 of 0 topics confident (0%)".

### Name-collision rules (existing tests must stay green)
- There must be only **one** `role="status"` element on the page, the existing "No topics yet."
  paragraph. TASK-001 AC2 calls an unscoped `getByRole("status")`. The count line and the no-match
  message therefore have no role and no `aria-live`.
- The edit and new-topic forms already have comboboxes named "Category" and "Status". The new
  comboboxes are named "Filter by category" and "Filter by status". Testing Library matches string
  names exactly, so these do not collide. Do not shorten the labels.
- The search input is a `searchbox`, so it cannot collide with the "Title" or "Notes" textboxes.
- The "Topics" column header is a `columnheader`, while the list is a `list` named "Topics". Their
  roles differ, so they do not collide.
- The new region is named "Progress". The existing region is named "Due today".

### Validation and errors
Nothing here can fail for the user. Select values only come from the rendered options, and the Zod
`.parse` calls are type narrowing only. Any search text is accepted. Empty or whitespace-only text
means no text filter. Division by zero is avoided by the rules above (`null` average, 0%).

### Alternative rejected
Doing the filtering inside `TopicList`, with the filter state also held there, was rejected. It
breaks the `src/CLAUDE.md` layering rule (no filtering logic in components). It would also make the
progress summary and the "Showing n of total" line need a second copy of the logic. Pure
`filterTopics`/`progressSummary` in the store can be unit-tested directly. Also rejected: giving the
count line `role="status" aria-live="polite"`. It would add a second status element and break the
existing TASK-001 AC2 test.

## Implementation plan

**Files**
- `src/topics/schema.ts`: add `ALL`, `CategoryFilterSchema`/`CategoryFilter`, `StatusFilterSchema`/`StatusFilter`.
- `src/topics/store.ts`: add `TopicFilter`, `DEFAULT_FILTER`, `filterTopics`, `CategoryProgress`,
  `ProgressSummary`, `progressSummary`, `formatAvgConfidence`.
- `src/ui/TopicFilters.tsx` (new): the filter controls, the Clear filters button and the count line.
- `src/ui/ProgressSummary.tsx` (new): the Progress region with the table and the overall line.
- `src/App.tsx`: filter state, filtered list, summary, and the new empty-state branch.
- `test/filter.test.ts` (new, test-writer): unit tests for the store functions.
- `test/filter-ui.test.tsx` (new, test-writer): UI tests through `<App>`.
- Optional, only if styling is wanted: the existing stylesheet. No new dependencies.

**Steps**
1. schema.ts: add the filter schemas and types. Leave `TopicSchema` untouched.
2. store.ts: add `TopicFilter` and `DEFAULT_FILTER`, then `filterTopics` following the matching rules.
3. store.ts: add `progressSummary` (iterate `CATEGORIES` to build rows) and `formatAvgConfidence`.
4. ui/ProgressSummary.tsx: render the region, table and overall line exactly as in the Design.
5. ui/TopicFilters.tsx: render the two selects, the searchbox, the Clear filters button and the count line.
6. App.tsx: add `filter` state (default `DEFAULT_FILTER`, never saved), compute `visible` and `summary`,
   render `ProgressSummary` and `TopicFilters`, and replace the list branch with the 3-way branch above.
   Do not change `commit` and do not reset the filter in it (AC7).
7. Run `npm run verify`. Coverage must stay within the thresholds, so the store branches (null average,
   0%, empty query) need unit tests.

**Test map**
- AC1: `filter.test.ts` "AC1: filterTopics keeps only the chosen category"; `filter-ui.test.tsx`
  "AC1: Filter by category defaults to All categories and narrows the list".
- AC2: `filter.test.ts` "AC2: filterTopics keeps only the chosen status"; UI "AC2: Filter by status
  defaults to All statuses and narrows the list".
- AC3: `filter.test.ts` "AC3: query matches title or notes, ignoring case and surrounding spaces" and
  "AC3: blank query matches everything"; UI "AC3: Search topics narrows the list by title and notes".
- AC4: `filter.test.ts` "AC4: category, status and query combine with AND"; UI "AC4: combined filters
  show only matching topics and Showing n of total topics".
- AC5: UI "AC5: no matches shows No topics match your filters. and Clear filters restores defaults"
  (assert that both comboboxes show the default option, the searchbox is empty and all items are back),
  and "AC5: an empty saved list still shows No topics yet. and not the no-match message".
- AC6: `filter.test.ts` "AC6: progressSummary has one row per category in CATEGORIES order",
  "AC6: average is null and formats as - for an empty category, one decimal otherwise",
  "AC6: percent confident is rounded and 0 with no topics"; UI "AC6: Progress table shows the
  columns, rows and overall line".
- AC7: UI "AC7: filters persist across add, edit, review and delete and the summary counts all topics".
- AC8: UI "AC8: filters reset to defaults after re-render with the same storage and topics are
  unchanged" (render, set filters, `unmount()`, render again with the same `memoryStorage`, then assert
  the defaults and that `loadTopics(storage)` is unchanged).

**Risks**
- Backward compatibility: no persisted change. Existing tests rely on a single `role="status"`, a
  `list` named "Topics" that is present whenever topics exist and the filters are at their defaults,
  and form-scoped "Category"/"Status" comboboxes. The Design keeps all three.
- `type="search"` gives the role `searchbox`. A test that uses `getByRole("textbox", { name: "Search topics" })`
  will fail. The test-writer must use `searchbox`.
- `toFixed(1)` rounds binary floats (for example 0.25 -> "0.3", 1.05 -> "1.1"). Tests should use averages
  that are not on a .x5 tie.
- Hidden topics: editing a topic so that it no longer matches (or adding one in another category)
  makes it disappear from the list. That is correct per AC7, because the filters stay as they were.
  Do not auto-clear.
- When the filtered list becomes empty, `TopicList` unmounts and loses any open edit or review state.
  This is acceptable.
- The summary must be computed from `topics`, not `visible`. This is easy to get wrong, and the AC7
  test checks it.
- With the starter pack (14 or more topics, all `todo`), the overall line is "0 of N topics confident (0%)".

## Review notes
**Verdict:** APPROVE

Reviewed the uncommitted TASK-003 diff on `feat/task-003-filter-and-progress` (stacked on TASK-002).
I ran `npm run verify` myself: secret scan, lint, typecheck, 134/134 tests and build all passed.
Coverage is 100% statements/lines/functions and 96.07% branches. Every new store branch is covered.

Findings:
- PASS AC1: `src/topics/store.ts:168`, `src/ui/TopicFilters.tsx:20-35` ("All categories" first, then
  `CATEGORIES`). Tests: `test/filter.test.ts:30,36`, `test/filter-ui.test.tsx:173,183`.
- PASS AC2: `store.ts:169`, `TopicFilters.tsx:36-51`. Tests: `filter.test.ts:43`, `filter-ui.test.tsx:189`.
- PASS AC3: `store.ts:166,170` (trim + lowercase, plain `includes`, no regex). Tests:
  `filter.test.ts:49,55,62` (literal `(n)`, `.`, `.*`, blank/whitespace), `filter-ui.test.tsx:200`.
- PASS AC4: AND of all three criteria in a single predicate (`store.ts:165-172`). Count line at
  `TopicFilters.tsx:71-73`. Tests: `filter.test.ts:67`, `filter-ui.test.tsx:210`.
- PASS AC5: 3-way branch in `src/App.tsx` (existing `role="status"` first, then `.no-match` with no
  role, then `TopicList` with `visible`). Clear filters calls `onChange(DEFAULT_FILTER)`
  (`TopicFilters.tsx:62-69`). Tests: `filter-ui.test.tsx:220` (checks all three controls are back
  to defaults, the list is gone and then restored) and `:236` (empty list keeps "No topics yet.").
- PASS AC6: `store.ts:188-202`. Rows come from `CATEGORIES.map`; `avgConfidence` is null when the
  category is empty; `Math.round` is used and gives 0 when total is 0. `formatAvgConfidence` uses
  `toFixed(1)` or "-" (`store.ts:205`). `src/ui/ProgressSummary.tsx` matches the Design: a region named
  "Progress", `th scope=col/row`, and the overall line. Tests: `filter.test.ts:76,88,94,104` (33%, 67%,
  40%, 0%, 8/3 -> "2.7"), `filter-ui.test.tsx:242,266`.
- PASS AC7: the summary is computed from `topics`, not `visible` (`App.tsx:67`). `commit` does not
  reset the filter. Test `filter-ui.test.tsx:271` adds a topic in a hidden category, then reviews,
  edits and deletes. It checks the filter value, the visible list, "Showing n of total" and the overall
  line after each step.
- PASS AC8: the filter is only `useState(DEFAULT_FILTER)` (`App.tsx:42`). Nothing new writes to
  storage; the new components take no storage. Test `filter-ui.test.tsx:316` unmounts, renders again
  with the same storage, asserts the defaults and checks `loadTopics(storage)` is unchanged.
- PASS layering: all filtering and summary logic is in `store.ts`. The components only render and
  call `onChange`. `.parse` is used only to narrow select values.
- PASS "Confident" definition: `status === "confident"` (`store.ts:195,199`). This is reasonable: it
  is an explicit user choice, independent of the self-rated number. It is documented in the Design
  and pinned by `filter.test.ts:88`.
- PASS Due today: `DueToday` still gets `dueTopics(topics, ...)` and is never filtered (App.tsx).
- PASS accessibility and name collisions: every control has a visible `<label>`. The search input is
  `type="search"` (role searchbox). The count line and no-match text have no role, so there is still
  only one `role="status"` (the existing TASK-001 tests are green). The new names "Filter by
  category"/"Filter by status" do not collide with the form "Category"/"Status" comboboxes. The
  controls are not inside a `<form>`.
- PASS backward compatibility: the `TopicSchema`, `STORAGE_KEY` and `storage.ts` diffs are empty. The
  schema only gains UI-only filter types (`schema.ts:52-56`).
- PASS scope: nothing from "Out" was built (no persistence, sorting, charts, URL params or tags).
  The other changes are styling in `src/styles.css` (allowed by the plan) and the index row in
  `specs/README.md`.
- PASS gates: no changes to tsconfig, eslint, vite/vitest config, package.json, the lockfile, hooks
  or CI. No `.skip`/`.only`. No new dependencies.
- Non-blocking: no test checks directly that "Due today" ignores active filters. The code is clearly
  correct (`DueToday` still gets `dueTopics(topics, …)`). A follow-up test could set a category filter
  that hides a due topic and assert it is still listed under "Due today".
