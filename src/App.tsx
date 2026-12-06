import { useState } from "react";
import type { Clock } from "./clock";
import { loadTopics, type KeyValueStorage } from "./topics/storage";

export interface AppProps {
  storage?: KeyValueStorage;
  /** Injected clock; used by scheduling features. */
  now?: Clock;
}

export function App({ storage = window.localStorage }: AppProps) {
  const [topics] = useState(() => loadTopics(storage));

  return (
    <main className="app">
      <header>
        <h1>FDE Tracker</h1>
        <p className="tagline">Track and review your Forward Deployed Engineer topics.</p>
      </header>
      {topics.length === 0 ? (
        <p role="status">No topics yet.</p>
      ) : (
        <ul aria-label="Topics">
          {topics.map((t) => (
            <li key={t.id}>
              {t.title} <span className="category">{t.category}</span>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
