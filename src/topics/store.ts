import {
  CATEGORIES,
  MAX_CONFIDENCE,
  MAX_INTERVAL_DAYS,
  MAX_NOTES,
  MAX_TITLE,
  type Category,
  type CategoryFilter,
  type Rating,
  type Status,
  type StatusFilter,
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

/** A topic with no progress yet. */
function blankTopic({ title, category }: NewTopicInput, nowIso: string, id: string): Topic {
  return {
    id,
    title,
    category,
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
}

export function addTopic(topics: readonly Topic[], input: NewTopicInput, nowIso: string, id: string): TopicResult {
  const title = input.title.trim();
  const error = validateTitle(title);
  if (error) return { ok: false, error };
  const topic = blankTopic({ title, category: input.category }, nowIso, id);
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
  return STARTER_TOPICS.map((s) => blankTopic(s, nowIso, newId()));
}

export interface PackTopic {
  title: string;
  category: Category;
  notes: string;
}

const titleKey = (title: string): string => title.trim().toLowerCase();

/** Pack topics whose title is not in `topics`, ignoring case and surrounding spaces, in pack order. */
export function missingPackTopics(topics: readonly Topic[], pack: readonly PackTopic[]): PackTopic[] {
  const have = new Set(topics.map((t) => titleKey(t.title)));
  return pack.filter((p) => !have.has(titleKey(p.title)));
}

/** Appends the missing pack topics. Existing topics are never changed or reordered. */
export function addPack(
  topics: readonly Topic[],
  pack: readonly PackTopic[],
  nowIso: string,
  newId: () => string,
): Topic[] {
  const added = missingPackTopics(topics, pack).map((p) => ({ ...blankTopic(p, nowIso, newId()), notes: p.notes }));
  return [...topics, ...added];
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

export interface TopicFilter {
  category: CategoryFilter;
  status: StatusFilter;
  query: string;
}
export const DEFAULT_FILTER: TopicFilter = { category: "all", status: "all", query: "" };

/** Keeps the topics that match every criterion, in input order. Does not mutate the input. */
export function filterTopics(topics: readonly Topic[], filter: TopicFilter): Topic[] {
  const q = filter.query.trim().toLowerCase();
  return topics.filter(
    (t) =>
      (filter.category === "all" || t.category === filter.category) &&
      (filter.status === "all" || t.status === filter.status) &&
      (q === "" || t.title.toLowerCase().includes(q) || t.notes.toLowerCase().includes(q)),
  );
}

export interface CategoryProgress {
  category: Category;
  total: number;
  confident: number;
  avgConfidence: number | null;
}
export interface ProgressSummary {
  rows: CategoryProgress[];
  total: number;
  confident: number;
  percentConfident: number;
}

export function progressSummary(topics: readonly Topic[]): ProgressSummary {
  const rows = CATEGORIES.map((category): CategoryProgress => {
    const inCat = topics.filter((t) => t.category === category);
    const sum = inCat.reduce((acc, t) => acc + t.confidence, 0);
    return {
      category,
      total: inCat.length,
      confident: inCat.filter((t) => t.status === "confident").length,
      avgConfidence: inCat.length === 0 ? null : sum / inCat.length,
    };
  });
  const confident = topics.filter((t) => t.status === "confident").length;
  const total = topics.length;
  return { rows, total, confident, percentConfident: total === 0 ? 0 : Math.round((100 * confident) / total) };
}

/** "-" for null, otherwise one decimal place. */
export function formatAvgConfidence(avg: number | null): string {
  return avg === null ? "-" : avg.toFixed(1);
}
