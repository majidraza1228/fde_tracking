import { useState } from "react";
import type { Topic } from "../topics/schema";
import type { TopicEdit } from "../topics/store";
import { EditTopicForm } from "./EditTopicForm";

export interface TopicListProps {
  topics: readonly Topic[];
  /** Returns an error message, or null on success. */
  onUpdate: (id: string, edit: TopicEdit) => string | null;
  onDelete: (id: string) => void;
}

export function TopicList({ topics, onUpdate, onDelete }: TopicListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);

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
                {t.notes && <p className="notes">{t.notes}</p>}
              </div>
              <div className="actions">
                <button type="button" onClick={() => { setEditingId(t.id); }}>
                  Edit
                </button>
                <button type="button" aria-label={`Delete ${t.title}`} onClick={() => { onDelete(t.id); }}>
                  Delete
                </button>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
