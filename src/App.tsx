import { useEffect, useState } from "react";
import { systemClock, type Clock } from "./clock";
import { loadSavedTopics, saveTopics, type KeyValueStorage } from "./topics/storage";
import {
  addTopic,
  createStarterTopics,
  deleteTopic,
  dueTopics,
  reviewTopic,
  updateTopic,
  type NewTopicInput,
  type TopicEdit,
  type TopicResult,
} from "./topics/store";
import type { Rating, Topic } from "./topics/schema";
import { AddTopicForm } from "./ui/AddTopicForm";
import { DueToday } from "./ui/DueToday";
import { TopicList } from "./ui/TopicList";

export interface AppProps {
  storage?: KeyValueStorage;
  /** Injected clock. */
  now?: Clock;
  /** Injected id generator. */
  newId?: () => string;
}

export function App({ storage = window.localStorage, now = systemClock, newId = () => crypto.randomUUID() }: AppProps) {
  const [initial] = useState(() => {
    const saved = loadSavedTopics(storage);
    return saved === null
      ? { topics: createStarterTopics(now().toISOString(), newId), seeded: true }
      : { topics: saved, seeded: false };
  });
  const [topics, setTopics] = useState<Topic[]>(initial.topics);

  useEffect(() => {
    if (initial.seeded) saveTopics(storage, initial.topics);
    // Mount-only: persist the starter pack once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function commit(result: TopicResult): string | null {
    if (!result.ok) return result.error;
    setTopics(result.topics);
    saveTopics(storage, result.topics);
    return null;
  }

  const onAdd = (input: NewTopicInput) => commit(addTopic(topics, input, now().toISOString(), newId()));
  const onUpdate = (id: string, edit: TopicEdit) => commit(updateTopic(topics, id, edit, now().toISOString()));
  const onDelete = (id: string) => {
    commit({ ok: true, topics: deleteTopic(topics, id) });
  };
  const onReview = (id: string, rating: Rating) => {
    commit({ ok: true, topics: reviewTopic(topics, id, rating, now().toISOString()) });
  };
  const due = dueTopics(topics, now().toISOString());

  return (
    <main className="app">
      <header>
        <h1>FDE Tracker</h1>
        <p className="tagline">Track and review your Forward Deployed Engineer topics.</p>
      </header>
      <AddTopicForm onAdd={onAdd} />
      <DueToday topics={due} />
      {topics.length === 0 ? (
        <p role="status">No topics yet.</p>
      ) : (
        <TopicList topics={topics} onUpdate={onUpdate} onDelete={onDelete} onReview={onReview} />
      )}
    </main>
  );
}
