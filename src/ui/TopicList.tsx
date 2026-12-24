import { useState } from "react";
import { LONG_NOTES, RATINGS, type Rating, type Topic } from "../topics/schema";
import type { TopicEdit } from "../topics/store";
import { EditTopicForm } from "./EditTopicForm";

export interface TopicListProps {
  topics: readonly Topic[];
  /** Returns an error message, or null on success. */
  onUpdate: (id: string, edit: TopicEdit) => string | null;
  onDelete: (id: string) => void;
  onReview: (id: string, rating: Rating) => void;
}

export function TopicList({ topics, onUpdate, onDelete, onReview }: TopicListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  return (
    <ul aria-label="Topics">
      {topics.map((t) => (
        <li key={t.id}>
          {editingId === t.id ? (
            <EditTopicForm
              topic={t}
              onSave={(edit) => {
                const err = onUpdate(t.id, edit);
                if (err === null) setEditingId(null);
                return err;
              }}
              onCancel={() => { setEditingId(null); }}
            />
          ) : (
            <div className="topic">
              <div className="topic-main">
                <strong>{t.title}</strong>
                <span className="category">{t.category}</span>
                <span className={`status status-${t.status}`}>{t.status}</span>
                <span className="confidence">Confidence {t.confidence}/5</span>
                <span className="next-review">
                  {t.nextReviewOn === null ? "Not reviewed yet" : `Next review: ${t.nextReviewOn}`}
                </span>
                {t.notes.length > LONG_NOTES ? (
                  <details className="long-notes">
                    <summary>Show notes</summary>
                    <p className="notes">{t.notes}</p>
                  </details>
                ) : (
                  t.notes && <p className="notes">{t.notes}</p>
                )}
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="review-btn"
                  aria-label={`Review ${t.title}`}
                  aria-expanded={reviewingId === t.id}
                  onClick={() => { setReviewingId(reviewingId === t.id ? null : t.id); }}
                >
                  Review
                </button>
                <button type="button" onClick={() => { setEditingId(t.id); }}>
                  Edit
                </button>
                <button type="button" aria-label={`Delete ${t.title}`} onClick={() => { onDelete(t.id); }}>
                  Delete
                </button>
              </div>
              {reviewingId === t.id && (
                <div role="group" aria-label={`Rate ${t.title}`} className="rating-group">
                  {RATINGS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`rating rating-${r.toLowerCase()}`}
                      onClick={() => {
                        onReview(t.id, r);
                        setReviewingId(null);
                      }}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
