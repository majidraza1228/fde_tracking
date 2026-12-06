import {
  MAX_CONFIDENCE,
  MAX_INTERVAL_DAYS,
  MAX_NOTES,
  MAX_TITLE,
  type Category,
  type Rating,
  type Status,
  type Topic,
} from "./schema";
import { STARTER_TOPICS } from "./starter";

export type TopicResult = { ok: true; topics: Topic[] } | { ok: false; error: string };
export interface NewTopicInput {
  title: string;
  category: Category;
}
export interface TopicEdit {
  title: string;
  category: Category;
  status: Status;
  confidence: number;
  notes: string;
}

export const TITLE_REQUIRED = "Title is required";

function validateTitle(title: string): string | null {
  if (title === "") return TITLE_REQUIRED;
  if (title.length > MAX_TITLE) return `Title must be at most ${MAX_TITLE} characters`;
  return null;
}

export function addTopic(topics: readonly Topic[], input: NewTopicInput, nowIso: string, id: string): TopicResult {
  const title = input.title.trim();
  const error = validateTitle(title);
  if (error) return { ok: false, error };
  const topic: Topic = {
    id,
    title,
    category: input.category,
    status: "todo",
    confidence: 0,
    notes: "",
    reviewCount: 0,
    intervalDays: 0,
    lastReviewedAt: null,
    nextReviewOn: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return { ok: true, topics: [...topics, topic] };
}

export function updateTopic(topics: readonly Topic[], id: string, edit: TopicEdit, nowIso: string): TopicResult {
  const title = edit.title.trim();
  const error = validateTitle(title);
  if (error) return { ok: false, error };
  if (edit.notes.length > MAX_NOTES) return { ok: false, error: `Notes must be at most ${MAX_NOTES} characters` };
  if (!Number.isInteger(edit.confidence) || edit.confidence < 0 || edit.confidence > MAX_CONFIDENCE) {
    return { ok: false, error: `Confidence must be 0 to ${MAX_CONFIDENCE}` };
  }
  return {
    ok: true,
    topics: topics.map((t) => (t.id === id ? { ...t, ...edit, title, updatedAt: nowIso } : t)),
  };
}

export function deleteTopic(topics: readonly Topic[], id: string): Topic[] {
  return topics.filter((t) => t.id !== id);
}

export function createStarterTopics(nowIso: string, newId: () => string): Topic[] {
  return STARTER_TOPICS.map((s) => ({
    id: newId(),
    title: s.title,
    category: s.category,
    status: "todo" as const,
    confidence: 0,
    notes: "",
    reviewCount: 0,
    intervalDays: 0,
    lastReviewedAt: null,
    nextReviewOn: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}

export function nextInterval(prev: number, rating: Rating): number {
  let raw: number;
  switch (rating) {
    case "Again":
      raw = 1;
      break;
    case "Hard":
      raw = Math.max(1, Math.round(prev * 1.2));
      break;
    case "Good":
      raw = prev === 0 ? 3 : Math.max(prev + 1, Math.round(prev * 2.5));
      break;
    case "Easy":
      raw = prev === 0 ? 7 : Math.max(prev + 1, Math.round(prev * 4));
      break;
  }
  return Math.min(MAX_INTERVAL_DAYS, raw);
}

export function todayUtc(nowIso: string): string {
  return nowIso.slice(0, 10);
}

export function addDays(day: string, days: number): string {
  const [y = 0, m = 1, d = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const RATING_CONFIDENCE: Record<Rating, number> = { Again: 1, Hard: 2, Good: 4, Easy: 5 };

function statusAfterReview(current: Status, rating: Rating, interval: number): Status {
  if (rating === "Easy" && interval >= 21) return "confident";
  if (rating === "Again" || rating === "Hard") return "learning";
  if (current === "todo") return "learning";
  return current;
}

export function reviewTopic(topics: readonly Topic[], id: string, rating: Rating, nowIso: string): Topic[] {
  return topics.map((t) => {
    if (t.id !== id) return t;
    const n = nextInterval(t.intervalDays, rating);
    return {
      ...t,
      intervalDays: n,
      reviewCount: t.reviewCount + 1,
      lastReviewedAt: nowIso,
      nextReviewOn: addDays(todayUtc(nowIso), n),
      confidence: RATING_CONFIDENCE[rating],
      status: statusAfterReview(t.status, rating, n),
      updatedAt: nowIso,
    };
  });
}

export function dueTopics(topics: readonly Topic[], nowIso: string): Topic[] {
  const today = todayUtc(nowIso);
  return topics
    .filter((t) => t.nextReviewOn !== null && t.nextReviewOn <= today)
    .sort(
      (a, b) =>
        (a.nextReviewOn ?? "").localeCompare(b.nextReviewOn ?? "") || a.title.localeCompare(b.title, "en"),
    );
}
