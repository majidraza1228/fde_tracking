import type { PackTopic } from "../topics/store";

export interface NewTopicsProps {
  /** Feed topics the user does not have yet. */
  missing: readonly PackTopic[];
  onAdd: () => void;
}

export function NewTopics({ missing, onAdd }: NewTopicsProps) {
  return (
    <section aria-labelledby="new-topics-heading" className="study-packs">
      <h2 id="new-topics-heading">New topics</h2>
      {missing.length > 0 ? (
        <>
          <ul>
            {missing.map((t) => (
              <li key={t.title}>{t.title}</li>
            ))}
          </ul>
          <button type="button" onClick={onAdd}>
            Add {missing.length} new {missing.length === 1 ? "topic" : "topics"}
          </button>
        </>
      ) : (
        <p>You have all the new topics.</p>
      )}
    </section>
  );
}
