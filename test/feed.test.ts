import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AGENT_DESIGN_PACK } from "../src/topics/agentDesignPack";
import { FeedFileSchema, TOPIC_FEED, buildFeed } from "../src/topics/feed";
import { MAX_NOTES } from "../src/topics/schema";
import { STARTER_TOPICS } from "../src/topics/starter";

const topic = (title: string, over: Record<string, unknown> = {}) => ({
  title,
  category: "System design",
  notes: "Key idea",
  sources: ["https://example.com/a"],
  ...over,
});
const file = (...topics: unknown[]) => ({ topics });

describe("TASK-007: topic feed", () => {
  it("AC1: builds topics in file name order with sources at the end of the notes", () => {
    const two = topic("Two", { sources: ["https://example.com/a", "https://example.com/b"] });
    expect(buildFeed({ "2026-02-01-b.json": file(two), "2026-01-01-a.json": file(topic("One")) })).toEqual([
      { title: "One", category: "System design", notes: "Key idea\n\nSources\nhttps://example.com/a" },
      {
        title: "Two",
        category: "System design",
        notes: "Key idea\n\nSources\nhttps://example.com/a\nhttps://example.com/b",
      },
    ]);
  });

  it.each([
    ["not an object", null],
    ["no topics", file()],
    ["unknown category", file(topic("Bad", { category: "Cooking" }))],
    ["no source", file(topic("Bad", { sources: [] }))],
    ["a source that is not https", file(topic("Bad", { sources: ["http://example.com"] }))],
    ["blank notes", file(topic("Bad", { notes: " " }))],
    ["notes too long with sources", file(topic("Bad", { notes: "x".repeat(MAX_NOTES) }))],
    ["an unknown field", file(topic("Bad", { status: "confident" }))],
  ])("AC2: skips a file with %s and keeps the others", (_name, bad) => {
    expect(buildFeed({ "a.json": bad, "b.json": file(topic("Good")) }).map((t) => t.title)).toEqual(["Good"]);
  });

  it("AC3: every file in content/topics is valid and well named, and no title repeats", () => {
    const dir = join(process.cwd(), "content/topics");
    const names = readdirSync(dir);
    let count = 0;
    for (const name of names) {
      expect(name).toMatch(/^\d{4}-\d{2}-\d{2}-[a-z0-9-]+\.json$/);
      const parsed = FeedFileSchema.safeParse(JSON.parse(readFileSync(join(dir, name), "utf8")));
      expect(parsed.error?.issues ?? [], name).toEqual([]);
      count += parsed.data?.topics.length ?? 0;
    }
    expect(TOPIC_FEED).toHaveLength(count);
    const titles = [...STARTER_TOPICS, ...AGENT_DESIGN_PACK, ...TOPIC_FEED].map((t) => t.title.trim().toLowerCase());
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
  });
});
