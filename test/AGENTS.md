# test/: testing rules

Rules for any coding agent working in `test/` (Claude Code, GitHub Copilot, Codex, Cursor...).
The root `AGENTS.md` still applies. `test/CLAUDE.md` imports this file, so edit rules here only.

- Test user-visible behaviour: render `<App storage={memoryStorage()} now={fixedClock()} />` and drive
  it with `@testing-library/user-event`. Unit-test `src/topics/store.ts` directly for scheduling and
  filtering rules that are awkward to reach through the UI.
- Query by role and accessible name (`getByRole("button", { name: "Add topic" })`), not CSS classes.
- Name acceptance tests with the spec's AC id: `it("AC3: shows topics due today first", ...)`. The
  reviewer and CI trace ACs by these names.
- Deterministic only: use `memoryStorage()` and `fixedClock()` from `test/helpers.ts`, inject `newId`
  when ids matter. No timers, no real network, no reliance on test order or real `localStorage`.
- Assert persisted data by reading it back through `loadTopics(storage)`, exact shapes with `toEqual`.
- Never use `.skip`, `.only`, `.todo` or `xit`; the guard hook blocks them.
