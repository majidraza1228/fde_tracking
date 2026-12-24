# src/: application code rules

Rules for any coding agent working in `src/` (Claude Code, GitHub Copilot, Codex, Cursor...).
The root `AGENTS.md` still applies. `src/CLAUDE.md` imports this file, so edit rules here only.

- Layering: `topics/schema.ts` (Zod + types) -> `topics/store.ts` (pure functions over `Topic[]`, no
  React, no storage) -> `topics/storage.ts` (localStorage only) -> `App.tsx` and `ui/*.tsx` (render
  and wire events). Never put filtering, sorting or scheduling logic in a component.
- Types follow schemas: add a field to the Zod schema and derive the type with `z.infer`.
- New persisted fields must load old saved data: give them a Zod `.default(...)` or migrate in
  `storage.ts` (see the `storage-migration` skill). Never bump `STORAGE_KEY` without a migration.
- Time comes from an injected `Clock` (`src/clock.ts`). Never call `new Date()` or `Date.now()`
  elsewhere in `src/`. Dates are stored as ISO strings; "today" is the UTC calendar date.
- IDs come from an injected `newId` function (default `crypto.randomUUID`) so tests are deterministic.
- Components take `storage` and `now` as props (see `App.tsx`); only `main.tsx` uses real globals.
- Every input has a visible `<label>` or `aria-label`; buttons have text names.
