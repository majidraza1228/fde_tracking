import { MAX_CONFIDENCE, MAX_NOTES, MAX_TITLE, type Category, type Status, type Topic } from "./schema";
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
    createdAt: nowIso,
    updatedAt: nowIso,
  }));
}
