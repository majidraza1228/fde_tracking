import { useState, type SyntheticEvent } from "react";
import {
  CATEGORIES,
  CategorySchema,
  MAX_CONFIDENCE,
  MAX_NOTES,
  MAX_TITLE,
  STATUSES,
  StatusSchema,
  type Topic,
} from "../topics/schema";
import type { TopicEdit } from "../topics/store";

export interface EditTopicFormProps {
  topic: Topic;
  /** Returns an error message, or null on success. */
  onSave: (edit: TopicEdit) => string | null;
  onCancel: () => void;
}

const CONFIDENCE_LEVELS = Array.from({ length: MAX_CONFIDENCE + 1 }, (_, i) => i);

export function EditTopicForm({ topic, onSave, onCancel }: EditTopicFormProps) {
  const [draft, setDraft] = useState<TopicEdit>({
    title: topic.title,
    category: topic.category,
    status: topic.status,
    confidence: topic.confidence,
    notes: topic.notes,
  });
  const [error, setError] = useState<string | null>(null);

  function submit(e: SyntheticEvent) {
    e.preventDefault();
    setError(onSave(draft));
  }

  return (
    <form aria-label="Edit topic" className="topic-form" onSubmit={submit}>
      <label>
        Title
        <input
          type="text"
          maxLength={MAX_TITLE}
          value={draft.title}
          onChange={(e) => { setDraft({ ...draft, title: e.target.value }); }}
        />
      </label>
      <label>
        Category
        <select
          value={draft.category}
          onChange={(e) => { setDraft({ ...draft, category: CategorySchema.parse(e.target.value) }); }}
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label>
        Status
        <select value={draft.status} onChange={(e) => { setDraft({ ...draft, status: StatusSchema.parse(e.target.value) }); }}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <label>
        Confidence
        <select value={draft.confidence} onChange={(e) => { setDraft({ ...draft, confidence: Number(e.target.value) }); }}>
          {CONFIDENCE_LEVELS.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <label className="wide">
        Notes
        <textarea
          rows={4}
          maxLength={MAX_NOTES}
          value={draft.notes}
          onChange={(e) => { setDraft({ ...draft, notes: e.target.value }); }}
        />
      </label>
      <div className="actions">
        <button type="submit" className="primary">
          Save
        </button>
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}
