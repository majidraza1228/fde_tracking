import { z } from "zod";
import { CategorySchema, MAX_NOTES, MAX_TITLE } from "./schema";
import type { PackTopic } from "./store";

/** Notes as the user sees them, with the sources at the end. */
const withSources = (notes: string, sources: readonly string[]): string =>
  `${notes.trim()}\n\nSources\n${sources.join("\n")}`;

const FeedTopicSchema = z
  .strictObject({
    title: z.string().trim().min(1).max(MAX_TITLE),
    category: CategorySchema,
    notes: z.string().trim().min(1),
    sources: z.array(z.url({ protocol: /^https$/ })).min(1),
  })
  .refine((t) => withSources(t.notes, t.sources).length <= MAX_NOTES, {
    error: `Notes and sources together must be at most ${MAX_NOTES} characters`,
  });

/** One file in `content/topics/`. The format is described in the add-study-topics skill. */
export const FeedFileSchema = z.strictObject({ topics: z.array(FeedTopicSchema).min(1).max(5) });

/** Topics from every valid file, in file name order. Invalid files are skipped, so they cannot crash the app. */
export function buildFeed(files: Record<string, unknown>): PackTopic[] {
  return Object.entries(files)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .flatMap(([, content]) => FeedFileSchema.safeParse(content).data?.topics ?? [])
    .map(({ title, category, notes, sources }) => ({ title, category, notes: withSources(notes, sources) }));
}

export const TOPIC_FEED: readonly PackTopic[] = buildFeed(
  import.meta.glob("../../content/topics/*.json", { eager: true, import: "default" }),
);
