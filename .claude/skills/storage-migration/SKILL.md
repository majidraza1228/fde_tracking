---
name: storage-migration
description: Change the shape of data saved in localStorage safely (new or renamed topic fields, new keys). Use for any ticket that adds, renames or removes a persisted field.
allowed-tools: Read, Grep, Glob, Edit, Write, Bash(npm run verify), Bash(npx vitest run:*), Bash(git diff:*)
---

# Storage migration

People keep months of review history in their browser. A schema change must never wipe it.

Rules:
- Additive fields get a Zod `.default(...)` so data saved by older versions still parses.
- Renames, removals or type changes need an explicit migration in `src/topics/storage.ts`: read the old
  key or shape, convert, save under the new `STORAGE_KEY` version, and leave the old key in place.
- `loadTopics` never throws: invalid data falls back to an empty list.
- No destructive change without a spec that says so explicitly.

Steps:
1. Read the spec's Design section; confirm which fields change.
2. Update `src/topics/schema.ts` (with defaults) and, if needed, add the migration in `storage.ts`.
3. Add a test that loads a JSON fixture saved by the **previous** version and asserts the result.
4. Run `npm run verify`. Report: fields changed, migration (if any), test names added.
