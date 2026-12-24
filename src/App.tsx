import { useEffect, useState } from "react";
import { systemClock, type Clock } from "./clock";
import { AGENT_DESIGN_PACK } from "./topics/agentDesignPack";
import { TOPIC_FEED } from "./topics/feed";
import { loadSavedTopics, saveTopics, type KeyValueStorage } from "./topics/storage";
import {
  DEFAULT_FILTER,
  addPack,
  addTopic,
  createStarterTopics,
  deleteTopic,
  dueTopics,
  filterTopics,
  missingPackTopics,
  progressSummary,
  reviewTopic,
  updateTopic,
  type NewTopicInput,
  type PackTopic,
  type TopicFilter,
  type TopicEdit,
  type TopicResult,
} from "./topics/store";
import type { Rating, Topic } from "./topics/schema";
import { AddTopicForm } from "./ui/AddTopicForm";
import { DueToday } from "./ui/DueToday";
import { NewTopics } from "./ui/NewTopics";
import { ProgressSummary } from "./ui/ProgressSummary";
import { StudyPacks } from "./ui/StudyPacks";
import { TopicFilters } from "./ui/TopicFilters";
import { TopicList } from "./ui/TopicList";

export interface AppProps {
  storage?: KeyValueStorage;
  /** Injected clock. */
  now?: Clock;
  /** Injected id generator. */
  newId?: () => string;
  /** Topics written by the study topic agent. */
  feed?: readonly PackTopic[];
}

export function App({
  storage = window.localStorage,
  now = systemClock,
  newId = () => crypto.randomUUID(),
  feed = TOPIC_FEED,
}: AppProps) {
  const [initial] = useState(() => {
    const saved = loadSavedTopics(storage);
    return saved === null
      ? { topics: createStarterTopics(now().toISOString(), newId), seeded: true }
      : { topics: saved, seeded: false };
  });
  const [topics, setTopics] = useState<Topic[]>(initial.topics);
  const [filter, setFilter] = useState<TopicFilter>(DEFAULT_FILTER);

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
  const onAddPack = (pack: readonly PackTopic[]) => {
    commit({ ok: true, topics: addPack(topics, pack, now().toISOString(), newId) });
  };
  const due = dueTopics(topics, now().toISOString());
  const visible = filterTopics(topics, filter);
  const summary = progressSummary(topics);

  return (
    <main className="app">
      <header>
        <h1>FDE Tracker</h1>
        <p className="tagline">Track and review your Forward Deployed Engineer topics.</p>
      </header>
      <AddTopicForm onAdd={onAdd} />
      <DueToday topics={due} />
      <ProgressSummary summary={summary} />
      {feed.length > 0 && (
        <NewTopics
          missing={missingPackTopics(topics, feed)}
          onAdd={() => {
            onAddPack(feed);
          }}
        />
      )}
      <StudyPacks
        missing={missingPackTopics(topics, AGENT_DESIGN_PACK).length}
        total={AGENT_DESIGN_PACK.length}
        onAdd={() => {
          onAddPack(AGENT_DESIGN_PACK);
        }}
      />
      <TopicFilters filter={filter} onChange={setFilter} shown={visible.length} total={topics.length} />
      {topics.length === 0 ? (
        <p role="status">No topics yet.</p>
      ) : visible.length === 0 ? (
        <p className="no-match">No topics match your filters.</p>
      ) : (
        <TopicList topics={visible} onUpdate={onUpdate} onDelete={onDelete} onReview={onReview} />
      )}
    </main>
  );
}
