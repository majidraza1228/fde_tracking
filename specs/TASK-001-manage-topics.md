---
id: TASK-001
title: Add, edit and delete topics, with a starter FDE topic pack
status: in_review        # draft | ready | planned | in_progress | in_review | done
owner: majidraza1228
---

# TASK-001: Add, edit and delete topics, with a starter FDE topic pack

## Problem
The app can only display topics that are already saved, and there is no way to create any. Someone
preparing for Forward Deployed Engineer work needs a ready list of the usual topic areas to start
from, plus a way to add their own topics, track how far along each one is, and keep notes.

## Scope
- In: starter topic pack on first run; add a topic (title + category); edit a topic's title,
  category, status, confidence and notes; delete a topic; save every change to `localStorage`;
  load data saved by the scaffold version.
- Out: review scheduling and due dates (TASK-002); filtering, search and progress summary
  (TASK-003); import/export (TASK-004); undo; drag-and-drop ordering; tags; markdown rendering of
  notes; any server or account.

## Acceptance criteria
- [x] AC1: Given no saved data (the storage key is absent), when the app loads, then it shows the
  starter pack (at least 14 topics, at least 2 in every category) and saves it to storage.
- [x] AC2: Given saved data that is an empty list, when the app loads, then it shows the empty state
  "No topics yet." and does not re-add the starter pack.
- [x] AC3: Given the add form, when the user enters a title and picks a category and presses
  "Add topic", then the topic appears in the list and is saved with status `todo`, confidence 0,
  empty notes, `createdAt` and `updatedAt` from the clock, and an id from the injected `newId`.
- [x] AC4: Given the add form, when the title is blank or only spaces and the user presses
  "Add topic", then the error "Title is required" is shown and nothing is added or saved.
- [x] AC5: Given a saved topic, when the user presses its "Edit" button, changes title, category,
  status, confidence and notes, and presses "Save", then the list shows the new values and storage
  holds them with `updatedAt` set from the clock and `createdAt` unchanged.
- [x] AC6: Given a topic being edited, when the user presses "Cancel", then nothing changes in the
  list or in storage. When the edited title is blank, "Save" shows "Title is required" and saves nothing.
- [x] AC7: Given a saved topic, when the user presses its "Delete <title>" button, then the topic
  is removed from the list and from storage.
- [x] AC8: Given data saved by the scaffold version (topics with only `id`, `title`, `category`,
  `createdAt`), when the app loads, then those topics are shown with status `todo`, confidence 0,
  empty notes and `updatedAt` equal to `createdAt`, and are not replaced by the starter pack.

## API / interface changes
- `Topic` gains `status` (`"todo" | "learning" | "confident"`), `confidence` (integer 0..5),
  `notes` (string, max 2000 chars) and `updatedAt` (ISO datetime). Not breaking: old data loads (AC8).
- `App` gains an optional `newId?: () => string` prop (default `crypto.randomUUID`).
- `loadTopics` must tell "nothing saved" apart from "saved empty list" so AC1 and AC2 both hold.
- UI labels (tests rely on them): add form fields "Title" and "Category", button "Add topic";
  per-topic buttons "Edit", "Delete <title>"; edit form fields "Title", "Category", "Status",
  "Confidence", "Notes", buttons "Save" and "Cancel".

## Non-functional
- No new runtime dependencies. Starter pack is static data in `src/topics/starter.ts`.
- Corrupt storage still loads as an empty list without crashing (existing behaviour kept).
- All controls labelled; keyboard usable (native form elements).

## Design

### Data / type changes (`src/topics/schema.ts`)
- `export const STATUSES = ["todo", "learning", "confident"] as const;`
  `export const StatusSchema = z.enum(STATUSES); export type Status = z.infer<typeof StatusSchema>;`
- `export const MAX_TITLE = 120; export const MAX_NOTES = 2000; export const MAX_CONFIDENCE = 5;`
- `TopicSchema` becomes:
  ```ts
  z.object({
    id: z.string().min(1),
    title: z.string().trim().min(1).max(MAX_TITLE),
    category: CategorySchema,
    status: StatusSchema.default("todo"),
    confidence: z.number().int().min(0).max(MAX_CONFIDENCE).default(0),
    notes: z.string().max(MAX_NOTES).default(""),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime().optional(),
  }).transform((t) => ({ ...t, updatedAt: t.updatedAt ?? t.createdAt }))
  ```
  `export type Topic = z.output<typeof TopicSchema>` (all eight fields required, `updatedAt: string`).
  The defaults + transform are the scaffold-data migration (AC8); `STORAGE_KEY` stays `fde-tracker:v1`.
  Field order in the transform output does not matter for `toEqual`.
- `TopicListSchema = z.array(TopicSchema)` unchanged.

### Storage contract (`src/topics/storage.ts`)
- New: `loadSavedTopics(storage: KeyValueStorage): Topic[] | null`
  - key absent (`getItem` returns `null`) -> `null`
  - valid JSON matching `TopicListSchema` -> parsed topics (may be `[]`)
  - unparsable JSON or schema mismatch -> `[]` (corrupt = empty list, never a crash, never re-seeded)
- `loadTopics(storage): Topic[]` kept, now `return loadSavedTopics(storage) ?? [];` (same behaviour as
  today for callers and tests).
- `saveTopics` unchanged.

### Pure store (`src/topics/store.ts`, no React, no storage, no clock)
```ts
export type TopicResult = { ok: true; topics: Topic[] } | { ok: false; error: string };
export interface NewTopicInput { title: string; category: Category }
export interface TopicEdit { title: string; category: Category; status: Status; confidence: number; notes: string }

export const TITLE_REQUIRED = "Title is required";

addTopic(topics: readonly Topic[], input: NewTopicInput, nowIso: string, id: string): TopicResult
updateTopic(topics: readonly Topic[], id: string, edit: TopicEdit, nowIso: string): TopicResult
deleteTopic(topics: readonly Topic[], id: string): Topic[]
createStarterTopics(nowIso: string, newId: () => string): Topic[]
```
- `addTopic`: title is trimmed; blank -> `{ ok: false, error: TITLE_REQUIRED }`. Otherwise appends
  (end of list) `{ id, title: trimmed, category, status: "todo", confidence: 0, notes: "",
  createdAt: nowIso, updatedAt: nowIso }`. Never mutates the input array.
- `updateTopic`: title trimmed; blank -> `TITLE_REQUIRED`. Replaces only the matching topic with the
  edited fields + `updatedAt: nowIso`, keeping `id` and `createdAt`. Unknown id -> `{ ok: true, topics }`
  unchanged copy (no-op, not an error).
- Defensive bounds (UI already prevents them; messages not AC-bound): title longer than `MAX_TITLE`
  -> error `"Title must be at most 120 characters"`; notes longer than `MAX_NOTES` -> error
  `"Notes must be at most 2000 characters"`; confidence not an integer in 0..5 -> error
  `"Confidence must be 0 to 5"`. These exist so a saved list can never fail `TopicListSchema` on the
  next load (which would make the whole list load as empty).
- `deleteTopic`: returns a new array without the matching id; unknown id -> unchanged copy.
- `createStarterTopics`: maps `STARTER_TOPICS` in order to full topics with `id: newId()`,
  `status: "todo"`, `confidence: 0`, `notes: ""`, `createdAt = updatedAt = nowIso`.

### Starter data (`src/topics/starter.ts`)
`export const STARTER_TOPICS: readonly NewTopicInput[]` (type imported from `store.ts` or declared
as `{ title: string; category: Category }`), static, exactly 2 per category, 14 total:
- Coding: "Arrays, hashing and two pointers"; "Graphs, BFS and DFS"
- System design: "Design a rate limiter"; "Caching and consistency trade-offs"
- LLMs and agents: "Prompting and evaluation"; "Retrieval-augmented generation (RAG)"
- Data and SQL: "SQL joins and window functions"; "Data modelling for analytics"
- Cloud and infra: "Containers and Kubernetes basics"; "Networking, DNS and load balancers"
- Customer scenarios: "Scoping a customer pilot"; "Debugging a production issue on-site"
- Behavioral: "Tell me about a conflict"; "Handling ambiguous requirements"
(Builder may adjust wording; counts and categories are the contract.)

### App contract (`src/App.tsx`)
- `AppProps` gains `newId?: () => string`; default `() => crypto.randomUUID()` (arrow, so it is not an
  unbound method call). `now` default becomes `systemClock`; `nowIso = now().toISOString()`.
- Initial state, computed in the `useState` initializer with no side effects:
  `saved = loadSavedTopics(storage)`; if `saved === null` -> `createStarterTopics(nowIso, newId)` and
  mark `seeded = true`; else `saved`.
- A mount-only `useEffect` calls `saveTopics(storage, topics)` when `seeded` (AC1). Nothing is
  written on load otherwise (empty, scaffold or corrupt data is left as-is until the user changes
  something).
- Every successful add/update/delete: `setTopics(next)` and `saveTopics(storage, next)` in the event
  handler. On `{ ok: false }` nothing is set or saved and the error is shown in that form.
- Empty list keeps the existing `<p role="status">No topics yet.</p>`; the add form is always shown.

### UI contract (`src/ui/`, native elements only)
- `AddTopicForm.tsx` — `<form aria-label="New topic">` with:
  - `<label>Title <input type="text" maxLength={120}></label>` (accessible name "Title")
  - `<label>Category <select>` options = `CATEGORIES`, default first (`"Coding"`)
  - `<button type="submit">Add topic</button>`
  - on error: `<p role="alert">Title is required</p>` inside the form; on success, title input is
    cleared and the error removed. Submit uses `onSubmit` + `preventDefault` (Enter works).
  - Props: `onAdd(input: NewTopicInput): string | null` (returns error message or null).
- `TopicList.tsx` — `<ul aria-label="Topics">`, one `<li>` per topic. View mode shows title, category,
  status and `Confidence n/5` text, notes (if any), and buttons:
  - `<button>Edit</button>` (name exactly "Edit")
  - `<button aria-label={`Delete ${title}`}>Delete</button>` (name "Delete <title>")
  - Only one topic in edit mode at a time; `editingId` state lives in `TopicList` (or `App`).
- `EditTopicForm.tsx` — rendered inside the topic's `<li>` in place of the view:
  `<form aria-label="Edit topic">` with labelled controls, prefilled from the topic:
  - "Title": `<input type="text" maxLength={120}>`
  - "Category": `<select>` of `CATEGORIES`
  - "Status": `<select>` options `todo`, `learning`, `confident` (option text = value)
  - "Confidence": `<select>` options `0`..`5` (text = value; parsed with `Number`)
  - "Notes": `<textarea maxLength={2000}>`
  - `<button type="submit">Save</button>`, `<button type="button">Cancel</button>`
  - blank title on Save -> `<p role="alert">Title is required</p>`, stays in edit mode, nothing saved.
  - Cancel -> leaves edit mode, discards local form state; no `setTopics`/`saveTopics` call.
  - Props: `topic`, `onSave(edit: TopicEdit): string | null`, `onCancel()`.
- Because the add and edit forms both have a "Title"/"Category" field, tests scope queries with
  `within(screen.getByRole("form", { name: "New topic" | "Edit topic" }))`.

### Validation and error rules (summary)
| Case | Where | Result |
| --- | --- | --- |
| blank/whitespace title on add or save | `store.ts` | `"Title is required"` alert, no state/storage change |
| title > 120, notes > 2000, confidence out of range | `store.ts` (UI `maxLength`/select prevent) | error string, no change |
| storage key absent | `storage.ts` -> `null` | starter pack shown and saved |
| storage `[]` | `storage.ts` -> `[]` | "No topics yet.", nothing written |
| corrupt storage | `storage.ts` -> `[]` | "No topics yet.", nothing written, no crash |
| scaffold-shape topics | Zod defaults + transform | loaded with defaults, not replaced |

### Alternative rejected
Bumping `STORAGE_KEY` to `fde-tracker:v2` with an explicit migration function in `storage.ts`.
Rejected: every new field has a natural default (and `updatedAt` derives from `createdAt`), so Zod
`.default()` + one `.transform()` migrates scaffold data in place with less code and no key juggling;
`src/CLAUDE.md` allows either, and the key bump would also force the "absent vs empty" logic to look
at two keys. Also rejected: making `loadTopics` itself return `Topic[] | null` — that would break the
existing `loadTopics` callers/tests for no gain; a new `loadSavedTopics` keeps them intact.

## Implementation plan

### Files
- `src/topics/schema.ts` (change): add `STATUSES`/`StatusSchema`, bounds constants, new fields with defaults, `updatedAt` transform.
- `src/topics/storage.ts` (change): add `loadSavedTopics` (null vs `[]`), make `loadTopics` delegate.
- `src/topics/store.ts` (create): pure `addTopic`, `updateTopic`, `deleteTopic`, `createStarterTopics`, `TITLE_REQUIRED`.
- `src/topics/starter.ts` (create): static 14-topic `STARTER_TOPICS` (2 per category).
- `src/ui/AddTopicForm.tsx` (create): "New topic" form with Title, Category, "Add topic", error alert.
- `src/ui/TopicList.tsx` (create): "Topics" list, per-item Edit / "Delete <title>" buttons, edit-mode switch.
- `src/ui/EditTopicForm.tsx` (create): "Edit topic" form with five fields, Save/Cancel, error alert.
- `src/App.tsx` (change): `newId` prop, seeding + mount save, handlers that call store then `saveTopics`.
- `test/store.test.ts` (create, test-writer): unit tests for store rules and starter pack shape.
- `test/topics.test.tsx` (create, test-writer): UI acceptance tests AC1..AC8.
- `test/app-shell.test.tsx` (change, test-writer): two existing tests need updating (see Risks); "lists saved topics" and the corrupt-data tests stay as-is.

### Steps
1. Schema: add statuses, constants, defaulted fields and the `updatedAt` transform; export `Topic` as `z.output`.
2. Storage: add `loadSavedTopics` returning `null` only for an absent key; `loadTopics` = `loadSavedTopics(...) ?? []`.
3. Starter: create `src/topics/starter.ts` with the 14 static `{ title, category }` entries.
4. Store: create `src/topics/store.ts` with `TopicResult`, input types, `TITLE_REQUIRED`, and the four pure functions (trim, bounds checks, immutability).
5. UI: create `AddTopicForm.tsx`, `EditTopicForm.tsx`, `TopicList.tsx` per the UI contract (labels, roles, form names exactly as specified).
6. App: add `newId` prop and `now` default, seed-on-absent in the `useState` initializer, mount-only `useEffect` save when seeded, wire add/update/delete handlers (`setTopics` + `saveTopics` on success, return error string otherwise).
7. Update the two affected existing tests in `test/app-shell.test.tsx` (test-writer stage), then run `npm run verify`.

### Test map
Seeded storage in UI tests uses `memoryStorage({ [STORAGE_KEY]: JSON.stringify([...]) })` or `saveTopics`;
`newId` is a counter (`id-1`, `id-2`, ...); clock is `fixedClock()` moved with `clock.set(...)` before Save.
- AC1: `topics.test.tsx` "AC1: seeds and saves the starter pack when nothing is saved" (14+ list items; `loadTopics(storage)` length >= 14 and equals rendered titles); `store.test.ts` "AC1: starter pack has at least 14 topics and at least 2 per category" (iterate `CATEGORIES` over `createStarterTopics`; all `todo`/0/""/timestamps = nowIso, ids from `newId`).
- AC2: `topics.test.tsx` "AC2: shows the empty state for a saved empty list and does not re-seed" (status text "No topics yet."; `storage.getItem(STORAGE_KEY)` still `"[]"`).
- AC3: `topics.test.tsx` "AC3: adds a topic with defaults, clock timestamps and injected id" (`loadTopics` `toEqual` exact object); `store.test.ts` "AC3: addTopic appends a trimmed todo topic without mutating input".
- AC4: `topics.test.tsx` "AC4: rejects a blank title on add" (type "   ", alert "Title is required", list/storage unchanged); `store.test.ts` "AC4: addTopic returns Title is required for blank titles".
- AC5: `topics.test.tsx` "AC5: edits all fields and saves with a new updatedAt" (`loadTopics` exact object, `createdAt` unchanged, `updatedAt` = moved clock); `store.test.ts` "AC5: updateTopic replaces fields, sets updatedAt, keeps id and createdAt".
- AC6: `topics.test.tsx` "AC6: cancel discards edits" and "AC6: saving a blank edited title shows Title is required and saves nothing" (storage string byte-identical before/after); `store.test.ts` "AC6: updateTopic rejects a blank title".
- AC7: `topics.test.tsx` "AC7: deletes a topic from the list and storage" (click "Delete <title>"); `store.test.ts` "AC7: deleteTopic removes only the matching id".
- AC8: `topics.test.tsx` "AC8: loads scaffold-shape topics with defaults and no starter pack" (only the seeded topic in the list; `loadTopics` `toEqual` with `status: "todo"`, `confidence: 0`, `notes: ""`, `updatedAt === createdAt`).
- Coverage (not AC-bound): `store.test.ts` cases for over-long title, over-long notes, out-of-range confidence, unknown id in update/delete; `loadSavedTopics` returns `null` / `[]` / `[]`-on-corrupt.

### Risks
- **Existing tests that must change** (unavoidable, the spec changes the behaviour they assert):
  1. "shows the title and an empty state with no saved topics" renders with an absent key, which now
     seeds the starter pack (AC1). Fix: seed `memoryStorage({ [STORAGE_KEY]: "[]" })`; keep the name or
     rename to "...with a saved empty list". Do not weaken it.
  2. "round-trips topics" saves a scaffold-shape topic and expects `loadTopics` to equal it; loading
     now fills defaults. Fix: expect `{ ...topic, status: "todo", confidence: 0, notes: "", updatedAt: topic.createdAt }`
     (or round-trip a full-shape topic). "lists saved topics" and the corrupt-data `it.each` stay valid unchanged.
- **Starter seeding side effect**: do not call `saveTopics` inside the `useState` initializer (StrictMode
  double-invokes it, and a second `newId` pass could save ids different from those rendered). Use the
  mount-only effect saving the exact state value.
- **Do not overwrite on load**: saving on every render/`[topics]` effect would rewrite corrupt data as
  `[]` and touch AC2 storage; only seed-save and user actions write.
- **Duplicate labels**: add and edit forms both expose "Title"/"Category"; the forms must have the exact
  accessible names "New topic" and "Edit topic" (a `<form>` only gets role `form` when it has a name).
- **"Edit" is not unique** when several topics exist; tests scope with `within(listitem)`. Builder must
  keep the button name exactly "Edit" (spec label), not "Edit <title>".
- **`crypto.randomUUID` default**: pass `() => crypto.randomUUID()`, not the bare method reference.
- **`exactOptionalPropertyTypes`**: `Topic` must be `z.output` so `updatedAt` is `string`, not
  `string | undefined`; `TopicSchema` is now a `ZodPipe`/transform, so any code using `.shape` or
  `.extend` on it will not compile (none exists today).
- **Bounds**: without the store-level length/confidence checks, one over-long value would make the whole
  list fail validation on next load and silently show as empty.
- **Clock**: only `clock.ts` may call `new Date()`; App uses `now().toISOString()` per action (read the
  clock at Save time, not at render time, so AC5's moved clock is honoured).
- **No new runtime dependencies**; native `<select>`/`<textarea>` only.

## Review notes
**Verdict:** APPROVE

Findings (reviewed uncommitted diff on `feat/task-001-manage-topics`; `npm run verify` run by reviewer: secret scan, lint, typecheck, 72/72 tests, coverage 99.05/95.83/97.67/98.88 vs 90/85/90/90, build all green):

- PASS AC1: `src/App.tsx:26-38` seeds via `createStarterTopics` only when `loadSavedTopics` returns `null`, saves in a mount-only effect; `src/topics/starter.ts:4-19` has 14 topics, 2 per category. Tests: `test/topics.test.tsx:166`, `test/store.test.ts:28`.
- PASS AC2: `src/topics/storage.ts:12` returns `null` only for an absent key; `[]` renders "No topics yet." and nothing is written. Test: `test/topics.test.tsx:177` (asserts storage still `"[]"`).
- PASS AC3: `src/topics/store.ts:25-40`, `src/App.tsx:47`. Tests: `test/topics.test.tsx:193` (exact `toEqual`, id `id-1`, clock timestamps), `test/store.test.ts:40`.
- PASS AC4: `src/topics/store.ts:19-20,26-28`; alert at `src/ui/AddTopicForm.tsx:41`. Tests: `test/topics.test.tsx:215` (storage byte-identical), `test/store.test.ts:50`.
- PASS AC5: `src/topics/store.ts:42-54` keeps `id`/`createdAt`, sets `updatedAt`; clock read at Save time (`src/App.tsx:48`). Tests: `test/topics.test.tsx:228`, `test/store.test.ts:62,69`.
- PASS AC6: Cancel only clears `editingId` (`src/ui/TopicList.tsx:28`); blank title keeps edit mode (`src/ui/TopicList.tsx:23-27`, `src/ui/EditTopicForm.tsx:33-36,99`). Tests: `test/topics.test.tsx:259,272`, `test/store.test.ts:74`.
- PASS AC7: `src/topics/store.ts:56-58`, button `aria-label` at `src/ui/TopicList.tsx:43`. Tests: `test/topics.test.tsx:286`, `test/store.test.ts:92`.
- PASS AC8 / backward compatibility: Zod defaults + `updatedAt` transform at `src/topics/schema.ts:26-38`; `STORAGE_KEY` unchanged (`src/topics/storage.ts:4`); `loadTopics` keeps old behaviour (`src/topics/storage.ts:22-24`). Tests: `test/topics.test.tsx:183`, `test/store.test.ts:119`, `test/app-shell.test.tsx:33`. Corrupt data still loads as `[]` (`test/app-shell.test.tsx:38`, `test/store.test.ts:115`) and App never writes on load unless seeding.
- PASS StrictMode seeding: the initializer has no side effects and the effect saves the exact `initial.topics` held in state. Checked with a scratch `<StrictMode>` render in a throwaway copy of the repo (not committed): `newId` was called 28 times (initializer runs twice), the saved ids were `id-1..id-14`, the rendered and saved counts matched (14), and the 2 writes were identical.
- PASS Scope: none of the Out items were built (no due dates, filter/search, import/export, undo, tags, markdown). No new dependencies; no `new Date()` outside `src/clock.ts`; no `console.log`.
- PASS Accessibility: every input/select/textarea is wrapped in a visible `<label>` (`src/ui/AddTopicForm.tsx:24-37`, `src/ui/EditTopicForm.tsx:40-90`); forms are named "New topic"/"Edit topic"; buttons have text names; the Delete button name is "Delete <title>".
- PASS Gates: no changes to package.json, lockfile, tsconfig, eslint, vite/vitest config, hooks, CI or scripts. No `.skip`/`.only`. The existing tests in `test/app-shell.test.tsx` were changed only as the Risks section requires (empty-list seed; round-trip now uses the full shape) and a scaffold-defaults test was added. No assertion was weakened.
- MINOR (non-blocking): `src/App.tsx:37` adds an inline `eslint-disable-next-line react-hooks/exhaustive-deps`. It is scoped to one line and matches the mount-only design, but `[initial, storage]` as deps would behave the same (`initial` is stable) and would remove the disable. Suggested follow-up.
- MINOR (non-blocking, scope): `.claude/agents/test-writer.md` (adds an `npx eslint test` step) is a factory process change outside this ticket's spec. Ship it as a separate `factory:` commit rather than in the TASK-001 commit.
- NOTE: `src/App.tsx:25` (default `now`/`newId`, used only by `main.tsx`) is the only uncovered line. This is acceptable.
