export interface StudyPacksProps {
  /** Pack topics the user does not have yet. */
  missing: number;
  total: number;
  onAdd: () => void;
}

export function StudyPacks({ missing, total, onAdd }: StudyPacksProps) {
  return (
    <section aria-labelledby="study-packs-heading" className="study-packs">
      <h2 id="study-packs-heading">Study packs</h2>
      {missing > 0 ? (
        <button type="button" onClick={onAdd}>
          Add {missing} AI agent design {missing === 1 ? "topic" : "topics"}
        </button>
      ) : (
        <p>All {total} AI agent design topics are in your list.</p>
      )}
    </section>
  );
}
