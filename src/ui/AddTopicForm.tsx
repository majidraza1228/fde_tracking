import { useState, type SyntheticEvent } from "react";
import { CATEGORIES, CategorySchema, MAX_TITLE, type Category } from "../topics/schema";
import type { NewTopicInput } from "../topics/store";

export interface AddTopicFormProps {
  /** Returns an error message, or null on success. */
  onAdd: (input: NewTopicInput) => string | null;
}

export function AddTopicForm({ onAdd }: AddTopicFormProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<Category>(CATEGORIES[0]);
  const [error, setError] = useState<string | null>(null);

  function submit(e: SyntheticEvent) {
    e.preventDefault();
    const err = onAdd({ title, category });
    setError(err);
    if (err === null) setTitle("");
  }

  return (
    <form aria-label="New topic" className="topic-form" onSubmit={submit}>
      <label>
        Title
        <input type="text" maxLength={MAX_TITLE} value={title} onChange={(e) => { setTitle(e.target.value); }} />
      </label>
      <label>
        Category
        <select value={category} onChange={(e) => { setCategory(CategorySchema.parse(e.target.value)); }}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="primary">
        Add topic
      </button>
      {error && <p role="alert" className="error">{error}</p>}
    </form>
  );
}
