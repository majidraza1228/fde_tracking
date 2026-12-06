import { TopicListSchema, type Topic } from "./schema";

/** localStorage key. Bump the version suffix only together with a migration. */
export const STORAGE_KEY = "fde-tracker:v1";

/** The subset of the Web Storage API the app needs, so tests can pass an in-memory fake. */
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

/** Reads saved topics. Missing, unparsable or invalid data yields an empty list, never a crash. */
export function loadTopics(storage: KeyValueStorage): Topic[] {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return [];
  try {
    const parsed = TopicListSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function saveTopics(storage: KeyValueStorage, topics: readonly Topic[]): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(topics));
}
