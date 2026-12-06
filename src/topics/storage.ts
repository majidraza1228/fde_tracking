import { TopicListSchema, type Topic } from "./schema";

/** localStorage key. Bump the version suffix only together with a migration. */
export const STORAGE_KEY = "fde-tracker:v1";

/** The subset of the Web Storage API the app needs, so tests can pass an in-memory fake. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

/** Reads saved topics. Returns null only when nothing was ever saved; corrupt data yields []. */
export function loadSavedTopics(storage: KeyValueStorage): Topic[] | null {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return null;
  try {
    const parsed = TopicListSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

/** Reads saved topics. Missing, unparsable or invalid data yields an empty list, never a crash. */
export function loadTopics(storage: KeyValueStorage): Topic[] {
  return loadSavedTopics(storage) ?? [];
}

export function saveTopics(storage: KeyValueStorage, topics: readonly Topic[]): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(topics));
}
