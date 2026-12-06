import { describe, expect, it } from "vitest";
import { CATEGORIES, type Topic } from "../src/topics/schema";
import { STORAGE_KEY, loadSavedTopics, loadTopics } from "../src/topics/storage";
import { TITLE_REQUIRED, addTopic, createStarterTopics, deleteTopic, updateTopic } from "../src/topics/store";
import { NO_REVIEW, memoryStorage } from "./helpers";

const NOW = "2026-01-05T09:00:00.000Z";
const LATER = "2026-01-06T10:00:00.000Z";
const base: Topic = {
  id: "a",
  title: "Alpha",
  category: "Coding",
  status: "todo",
  confidence: 0,
  notes: "",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...NO_REVIEW,
};
const other: Topic = { ...base, id: "b", title: "Beta", category: "Behavioral" };
const edit = { title: "New", category: "Data and SQL", status: "learning", confidence: 3, notes: "hi" } as const;

function counter() {
  let n = 0;
  return () => `id-${++n}`;
}

describe("starter pack", () => {
  it("AC1: starter pack has at least 14 topics and at least 2 per category", () => {
    const topics = createStarterTopics(NOW, counter());
    expect(topics.length).toBeGreaterThanOrEqual(14);
    for (const c of CATEGORIES) expect(topics.filter((t) => t.category === c).length).toBeGreaterThanOrEqual(2);
    topics.forEach((t, i) => {
      expect(t).toMatchObject({ id: `id-${i + 1}`, status: "todo", confidence: 0, notes: "", createdAt: NOW, updatedAt: NOW });
      expect(t.title.length).toBeGreaterThan(0);
    });
  });
});

describe("addTopic", () => {
  it("AC3: addTopic appends a trimmed todo topic without mutating input", () => {
    const input = [base];
    const res = addTopic(input, { title: "  Gamma  ", category: "Coding" }, NOW, "g");
    expect(res).toEqual({
      ok: true,
      topics: [base, { id: "g", title: "Gamma", category: "Coding", status: "todo", confidence: 0, notes: "", createdAt: NOW, updatedAt: NOW, ...NO_REVIEW }],
    });
    expect(input).toEqual([base]);
  });

  it.each([[""], ["   "]])("AC4: addTopic returns Title is required for blank title %j", (title) => {
    expect(addTopic([base], { title, category: "Coding" }, NOW, "g")).toEqual({ ok: false, error: TITLE_REQUIRED });
    expect(TITLE_REQUIRED).toBe("Title is required");
  });

  it("rejects an over-long title", () => {
    const res = addTopic([], { title: "x".repeat(121), category: "Coding" }, NOW, "g");
    expect(res).toEqual({ ok: false, error: "Title must be at most 120 characters" });
  });
});

describe("updateTopic", () => {
  it("AC5: updateTopic replaces fields, sets updatedAt, keeps id and createdAt", () => {
    const input = [base, other];
    const res = updateTopic(input, "a", edit, LATER);
    expect(res).toEqual({ ok: true, topics: [{ ...base, ...edit, updatedAt: LATER }, other] });
    expect(input).toEqual([base, other]);
  });

  it("AC5: updateTopic trims the title", () => {
    const res = updateTopic([base], "a", { ...edit, title: "  Trim  " }, LATER);
    expect(res).toMatchObject({ ok: true, topics: [{ title: "Trim" }] });
  });

  it("AC6: updateTopic rejects a blank title", () => {
    expect(updateTopic([base], "a", { ...edit, title: "   " }, LATER)).toEqual({ ok: false, error: TITLE_REQUIRED });
  });

  it("rejects over-long title, notes and bad confidence", () => {
    expect(updateTopic([base], "a", { ...edit, title: "x".repeat(121) }, LATER)).toEqual({ ok: false, error: "Title must be at most 120 characters" });
    expect(updateTopic([base], "a", { ...edit, notes: "x".repeat(2001) }, LATER)).toEqual({ ok: false, error: "Notes must be at most 2000 characters" });
    for (const confidence of [-1, 6, 2.5]) {
      expect(updateTopic([base], "a", { ...edit, confidence }, LATER)).toEqual({ ok: false, error: "Confidence must be 0 to 5" });
    }
  });

  it("treats an unknown id as a no-op", () => {
    expect(updateTopic([base], "zzz", edit, LATER)).toEqual({ ok: true, topics: [base] });
  });
});

describe("deleteTopic", () => {
  it("AC7: deleteTopic removes only the matching id", () => {
    const input = [base, other];
    expect(deleteTopic(input, "a")).toEqual([other]);
    expect(input).toEqual([base, other]);
  });

  it("returns an unchanged copy for an unknown id", () => {
    const input = [base];
    const out = deleteTopic(input, "zzz");
    expect(out).toEqual([base]);
    expect(out).not.toBe(input);
  });
});

describe("loadSavedTopics", () => {
  it("returns null when nothing is saved", () => {
    expect(loadSavedTopics(memoryStorage())).toBeNull();
  });

  it("returns an empty list for a saved empty list", () => {
    expect(loadSavedTopics(memoryStorage({ [STORAGE_KEY]: "[]" }))).toEqual([]);
  });

  it.each([["not json"], ['[{"id":""}]']])("returns an empty list for corrupt data %s", (raw) => {
    expect(loadSavedTopics(memoryStorage({ [STORAGE_KEY]: raw }))).toEqual([]);
  });

  it("AC8: fills defaults for scaffold-shape topics", () => {
    const scaffold = { id: "t1", title: "Old", category: "Coding", createdAt: "2026-01-01T00:00:00.000Z" };
    const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify([scaffold]) });
    expect(loadTopics(storage)).toEqual([{ ...scaffold, status: "todo", confidence: 0, notes: "", updatedAt: scaffold.createdAt, ...NO_REVIEW }]);
  });
});
