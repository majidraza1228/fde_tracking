import { describe, expect, it } from "vitest";
import { CATEGORIES, type Topic } from "../src/topics/schema";
import { DEFAULT_FILTER, filterTopics, formatAvgConfidence, progressSummary } from "../src/topics/store";
import { NO_REVIEW } from "./helpers";

const T0 = "2026-01-01T00:00:00.000Z";
const mk = (id: string, title: string, over: Partial<Topic> = {}): Topic => ({
  id,
  title,
  category: "Coding",
  status: "todo",
  confidence: 0,
  notes: "",
  createdAt: T0,
  updatedAt: T0,
  ...NO_REVIEW,
  ...over,
});

const topics: Topic[] = [
  mk("a", "Alpha", { category: "Coding", status: "todo", confidence: 1, notes: "Binary trees" }),
  mk("b", "Beta", { category: "System design", status: "learning", confidence: 2, notes: "CAP theorem" }),
  mk("c", "Gamma", { category: "Coding", status: "confident", confidence: 4, notes: "graphs" }),
  mk("d", "Delta", { category: "Coding", status: "learning", confidence: 3, notes: "alpha helper" }),
  mk("e", "Epsilon", { category: "Behavioral", status: "confident", confidence: 5 }),
];
const ids = (list: Topic[]) => list.map((t) => t.id);

describe("filterTopics", () => {
  it("AC1: filterTopics keeps only the chosen category", () => {
    expect(ids(filterTopics(topics, { ...DEFAULT_FILTER, category: "Coding" }))).toEqual(["a", "c", "d"]);
    expect(ids(filterTopics(topics, { ...DEFAULT_FILTER, category: "Behavioral" }))).toEqual(["e"]);
    expect(filterTopics(topics, { ...DEFAULT_FILTER, category: "Data and SQL" })).toEqual([]);
  });

  it("AC1: the default filter keeps every topic in input order without mutating the input", () => {
    const input = [...topics];
    const out = filterTopics(input, DEFAULT_FILTER);
    expect(ids(out)).toEqual(["a", "b", "c", "d", "e"]);
    expect(input).toEqual(topics);
  });

  it("AC2: filterTopics keeps only the chosen status", () => {
    expect(ids(filterTopics(topics, { ...DEFAULT_FILTER, status: "learning" }))).toEqual(["b", "d"]);
    expect(ids(filterTopics(topics, { ...DEFAULT_FILTER, status: "confident" }))).toEqual(["c", "e"]);
    expect(ids(filterTopics(topics, { ...DEFAULT_FILTER, status: "todo" }))).toEqual(["a"]);
  });

  it("AC3: query matches title or notes, ignoring case and surrounding spaces", () => {
    expect(ids(filterTopics(topics, { ...DEFAULT_FILTER, query: "  ALPHA " }))).toEqual(["a", "d"]);
    expect(ids(filterTopics(topics, { ...DEFAULT_FILTER, query: "cap THEOREM" }))).toEqual(["b"]);
    expect(filterTopics(topics, { ...DEFAULT_FILTER, query: "nothing like this" })).toEqual([]);
  });

  it("AC3: query is a literal substring, not a regex", () => {
    const special = [mk("x", "Big-O", { notes: "O(n) time. Really" }), mk("y", "Other", { notes: "On" })];
    expect(ids(filterTopics(special, { ...DEFAULT_FILTER, query: "(n)" }))).toEqual(["x"]);
    expect(ids(filterTopics(special, { ...DEFAULT_FILTER, query: "." }))).toEqual(["x"]);
    expect(filterTopics(special, { ...DEFAULT_FILTER, query: ".*" })).toEqual([]);
  });

  it("AC3: blank query matches everything", () => {
    expect(ids(filterTopics(topics, { ...DEFAULT_FILTER, query: "" }))).toHaveLength(5);
    expect(ids(filterTopics(topics, { ...DEFAULT_FILTER, query: "   " }))).toHaveLength(5);
  });

  it("AC4: category, status and query combine with AND", () => {
    expect(ids(filterTopics(topics, { category: "Coding", status: "learning", query: "alpha" }))).toEqual(["d"]);
    expect(ids(filterTopics(topics, { category: "Coding", status: "learning", query: "" }))).toEqual(["d"]);
    expect(filterTopics(topics, { category: "Behavioral", status: "learning", query: "" })).toEqual([]);
    expect(filterTopics(topics, { category: "Coding", status: "todo", query: "graphs" })).toEqual([]);
  });
});

describe("progressSummary", () => {
  it("AC6: progressSummary has one row per category in CATEGORIES order", () => {
    const s = progressSummary(topics);
    expect(s.rows.map((r) => r.category)).toEqual([...CATEGORIES]);
    const coding = s.rows[0];
    expect(coding).toMatchObject({ category: "Coding", total: 3, confident: 1 });
    expect(coding?.avgConfidence).toBeCloseTo(8 / 3, 5);
    expect(s.rows[1]).toEqual({ category: "System design", total: 1, confident: 0, avgConfidence: 2 });
    expect(s.rows[6]).toEqual({ category: "Behavioral", total: 1, confident: 1, avgConfidence: 5 });
    expect(s.total).toBe(5);
    expect(s.confident).toBe(2);
  });

  it("AC6: confident means status confident, not a high confidence number", () => {
    const s = progressSummary([mk("a", "A", { status: "learning", confidence: 5 }), mk("b", "B", { status: "confident", confidence: 0 })]);
    expect(s.confident).toBe(1);
    expect(s.rows[0]).toMatchObject({ total: 2, confident: 1 });
  });

  it("AC6: average is null and formats as - for an empty category, one decimal otherwise", () => {
    const s = progressSummary(topics);
    expect(s.rows[2]).toEqual({ category: "LLMs and agents", total: 0, confident: 0, avgConfidence: null });
    expect(formatAvgConfidence(null)).toBe("-");
    expect(formatAvgConfidence(0)).toBe("0.0");
    expect(formatAvgConfidence(3.5)).toBe("3.5");
    expect(formatAvgConfidence(2)).toBe("2.0");
    expect(formatAvgConfidence(8 / 3)).toBe("2.7");
  });

  it("AC6: percent confident is rounded and 0 with no topics", () => {
    const empty = progressSummary([]);
    expect(empty).toMatchObject({ total: 0, confident: 0, percentConfident: 0 });
    expect(empty.rows).toHaveLength(CATEGORIES.length);
    expect(empty.rows.every((r) => r.total === 0 && r.avgConfidence === null)).toBe(true);

    const third = progressSummary([mk("a", "A", { status: "confident" }), mk("b", "B"), mk("c", "C")]);
    expect(third.percentConfident).toBe(33);
    const twoThirds = progressSummary([mk("a", "A", { status: "confident" }), mk("b", "B", { status: "confident" }), mk("c", "C")]);
    expect(twoThirds.percentConfident).toBe(67);
    expect(progressSummary(topics).percentConfident).toBe(40);
  });
});
