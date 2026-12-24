import { describe, expect, it } from "vitest";
import { AGENT_DESIGN_PACK } from "../src/topics/agentDesignPack";
import { MAX_NOTES, TopicSchema, type Topic } from "../src/topics/schema";
import { addPack, missingPackTopics, type PackTopic } from "../src/topics/store";
import { NO_REVIEW } from "./helpers";

const NOW = "2026-01-05T09:00:00.000Z";
const T0 = "2026-01-01T00:00:00.000Z";
const PACK: PackTopic[] = [
  { title: "Agent design: One", category: "LLMs and agents", notes: "n1" },
  { title: "Agent design: Two", category: "System design", notes: "n2" },
];
const mine: Topic = {
  id: "mine",
  title: "  agent DESIGN: one ",
  category: "Coding",
  status: "confident",
  confidence: 5,
  notes: "my own notes",
  reviewCount: 4,
  intervalDays: 30,
  lastReviewedAt: T0,
  nextReviewOn: "2026-01-31",
  createdAt: T0,
  updatedAt: T0,
};

function counter() {
  let n = 0;
  return () => `id-${++n}`;
}

describe("TASK-006: agent design pack", () => {
  it("AC1: the pack has 12 valid topics with unique prefixed titles and notes", () => {
    expect(AGENT_DESIGN_PACK).toHaveLength(12);
    expect(new Set(AGENT_DESIGN_PACK.map((t) => t.title.toLowerCase())).size).toBe(12);
    for (const t of AGENT_DESIGN_PACK) {
      expect(t.title).toMatch(/^Agent design: \S/);
      expect(t.notes.trim()).not.toBe("");
      expect(t.notes.length, t.title).toBeLessThanOrEqual(MAX_NOTES);
    }
    for (const t of addPack([], AGENT_DESIGN_PACK, NOW, counter())) {
      expect(TopicSchema.safeParse(t).success, t.title).toBe(true);
    }
  });

  it("AC2: addPack appends topics with notes and default progress", () => {
    expect(addPack([], PACK, NOW, counter())).toEqual([
      { id: "id-1", ...PACK[0], status: "todo", confidence: 0, createdAt: NOW, updatedAt: NOW, ...NO_REVIEW },
      { id: "id-2", ...PACK[1], status: "todo", confidence: 0, createdAt: NOW, updatedAt: NOW, ...NO_REVIEW },
    ]);
  });

  it("AC3: addPack leaves existing topics untouched", () => {
    const input = [mine];
    const before = structuredClone(input);
    const out = addPack(input, PACK, NOW, counter());
    expect(out[0]).toBe(mine);
    expect(input).toEqual(before);
  });

  it("AC4: matches titles ignoring case and spaces", () => {
    expect(missingPackTopics([mine], PACK)).toEqual([PACK[1]]);
    expect(addPack([mine], PACK, NOW, counter()).map((t) => t.id)).toEqual(["mine", "id-1"]);
  });

  it("AC5: adding the pack twice adds nothing the second time", () => {
    const newId = counter();
    const once = addPack([], PACK, NOW, newId);
    expect(missingPackTopics(once, PACK)).toEqual([]);
    expect(addPack(once, PACK, NOW, newId)).toEqual(once);
  });
});
