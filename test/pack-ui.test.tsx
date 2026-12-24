import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";
import { AGENT_DESIGN_PACK } from "../src/topics/agentDesignPack";
import { LONG_NOTES, type Topic } from "../src/topics/schema";
import { STORAGE_KEY, loadTopics } from "../src/topics/storage";
import { NO_REVIEW, fixedClock, memoryStorage } from "./helpers";

const T0 = "2026-01-01T00:00:00.000Z";
const ALL_ADDED = "All 12 AI agent design topics are in your list.";
const reviewed: Topic = {
  id: "a",
  title: "Alpha",
  category: "Coding",
  status: "learning",
  confidence: 4,
  notes: "keep me",
  reviewCount: 2,
  intervalDays: 8,
  lastReviewedAt: T0,
  nextReviewOn: "2026-01-09",
  createdAt: T0,
  updatedAt: T0,
};
const first = AGENT_DESIGN_PACK[0];
if (first === undefined) throw new Error("the pack is empty");

function setup(initial?: unknown) {
  const storage = memoryStorage(initial === undefined ? {} : { [STORAGE_KEY]: JSON.stringify(initial) });
  const user = userEvent.setup();
  let n = 0;
  render(<App storage={storage} now={fixedClock()} newId={() => `id-${++n}`} />);
  return { storage, user };
}
const packs = () => within(screen.getByRole("region", { name: "Study packs" }));
const items = () => within(screen.getByRole("list", { name: "Topics" })).getAllByRole("listitem");

describe("TASK-006: study packs", () => {
  it("AC2: adds and saves the pack after existing topics", async () => {
    const { storage, user } = setup([reviewed]);
    await user.click(packs().getByRole("button", { name: "Add 12 AI agent design topics" }));
    expect(items()).toHaveLength(13);
    const now = "2026-01-05T09:00:00.000Z";
    expect(loadTopics(storage).slice(1)).toEqual(
      AGENT_DESIGN_PACK.map((t, i) => ({
        id: `id-${i + 1}`,
        ...t,
        status: "todo",
        confidence: 0,
        createdAt: now,
        updatedAt: now,
        ...NO_REVIEW,
      })),
    );
  });

  it("AC3: existing progress is saved unchanged", async () => {
    const { storage, user } = setup([reviewed]);
    await user.click(packs().getByRole("button", { name: "Add 12 AI agent design topics" }));
    expect(loadTopics(storage)[0]).toEqual(reviewed);
  });

  it("AC4: counts and adds only missing topics", async () => {
    const own = { ...reviewed, title: first.title.toUpperCase() };
    const { storage, user } = setup([own]);
    await user.click(packs().getByRole("button", { name: "Add 11 AI agent design topics" }));
    const saved = loadTopics(storage);
    expect(saved).toHaveLength(12);
    expect(saved[0]).toEqual(own);
    expect(saved.some((t) => t.title === first.title)).toBe(false);
  });

  it("AC5: shows the all-added text, and the button again after a delete", async () => {
    const { storage, user } = setup([]);
    await user.click(packs().getByRole("button", { name: "Add 12 AI agent design topics" }));
    expect(packs().getByText(ALL_ADDED)).toBeInTheDocument();
    expect(packs().queryByRole("button")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: `Delete ${first.title}` }));
    expect(packs().queryByText(ALL_ADDED)).not.toBeInTheDocument();
    await user.click(packs().getByRole("button", { name: "Add 1 AI agent design topic" }));
    expect(loadTopics(storage)).toHaveLength(12);
  });

  it("AC6: long notes are collapsed until opened", async () => {
    const notes = "x".repeat(LONG_NOTES + 1);
    const { user } = setup([{ ...reviewed, notes }]);
    expect(screen.getByText(notes)).not.toBeVisible();
    await user.click(screen.getByText("Show notes"));
    expect(screen.getByText(notes)).toBeVisible();
  });

  it("AC6: notes at the limit are shown in full", () => {
    const notes = "x".repeat(LONG_NOTES);
    setup([{ ...reviewed, notes }]);
    expect(screen.getByText(notes)).toBeVisible();
    expect(screen.queryByText("Show notes")).not.toBeInTheDocument();
  });

  it("AC7: a first run and old saved data load without pack topics", () => {
    const { storage } = setup();
    expect(loadTopics(storage).some((t) => t.title.startsWith("Agent design: "))).toBe(false);
    expect(packs().getByRole("button", { name: "Add 12 AI agent design topics" })).toBeInTheDocument();
  });

  it("AC7: scaffold-shape data loads and is not changed until the button is clicked", () => {
    const scaffold = [{ id: "t1", title: "Old topic", category: "Coding", createdAt: T0 }];
    const { storage } = setup(scaffold);
    expect(items()).toHaveLength(1);
    expect(storage.getItem(STORAGE_KEY)).toBe(JSON.stringify(scaffold));
  });
});
