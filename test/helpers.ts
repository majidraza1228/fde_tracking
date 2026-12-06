import type { Clock } from "../src/clock";
import type { KeyValueStorage } from "../src/topics/storage";

/** In-memory stand-in for localStorage. Each test creates its own. */
export function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

/** A clock fixed at `iso` that can be moved forward by tests. */
export function fixedClock(iso = "2026-01-05T09:00:00.000Z"): Clock & { set(next: string): void } {
  let current = new Date(iso);
  const clock = (() => new Date(current)) as Clock & { set(next: string): void };
  clock.set = (next) => {
    current = new Date(next);
  };
  return clock;
}

/** Review fields of a topic that was never reviewed (TASK-002 defaults). */
export const NO_REVIEW = { reviewCount: 0, intervalDays: 0, lastReviewedAt: null, nextReviewOn: null } as const;
