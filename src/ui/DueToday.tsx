import type { Topic } from "../topics/schema";

export function DueToday({ topics }: { topics: readonly Topic[] }) {
  return (
    <section aria-labelledby="due-today-heading" className="due-today">
      <h2 id="due-today-heading">Due today</h2>
      {topics.length > 0 ? (
        <>
          <p className="due-count">{topics.length} due</p>
          <ul aria-label="Due topics">
            {topics.map((t) => (
              <li key={t.id}>{t.title}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>Nothing due today.</p>
      )}
    </section>
  );
}
