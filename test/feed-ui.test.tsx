import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";
import type { Topic } from "../src/topics/schema";
import { STORAGE_KEY, loadTopics } from "../src/topics/storage";
import type { PackTopic } from "../src/topics/store";
import { NO_REVIEW, fixedClock, memoryStorage } from "./helpers";

const T0 = "2026-01-01T00:00:00.000Z";
const NOW = "2026-01-05T09:00:00.000Z";
const FEED: PackTopic[] = [
  { title: "Feed one", category: "System design", notes: "n1" },
  { title: "Feed two", category: "Coding", notes: "n2" },
];
const mine: Topic = {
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

function setup(initial: unknown, feed: readonly PackTopic[] = FEED) {
  const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify(initial) });
  const user = userEvent.setup();
  let n = 0;
  render(<App storage={storage} now={fixedClock()} newId={() => `id-${++n}`} feed={feed} />);
  return { storage, user };
}
const section = () => within(screen.getByRole("region", { name: "New topics" }));
const listed = () => section().getAllByRole("listitem").map((li) => li.textContent);

describe("TASK-007: new topics section", () => {
  it("AC4: lists the new topics and saves them after the existing ones", async () => {
    const { storage, user } = setup([mine]);
    expect(listed()).toEqual(["Feed one", "Feed two"]);
    await user.click(section().getByRole("button", { name: "Add 2 new topics" }));
    const blank = { status: "todo", confidence: 0, createdAt: NOW, updatedAt: NOW, ...NO_REVIEW };
    expect(loadTopics(storage)).toEqual([
      mine,
      { id: "id-1", ...FEED[0], ...blank },
      { id: "id-2", ...FEED[1], ...blank },
    ]);
  });

  it("AC5: lists, counts and adds only the missing topics", async () => {
    const own = { ...mine, title: " FEED one " };
    const { storage, user } = setup([own]);
    expect(listed()).toEqual(["Feed two"]);
    await user.click(section().getByRole("button", { name: "Add 1 new topic" }));
    expect(loadTopics(storage).map((t) => t.id)).toEqual(["a", "id-1"]);
  });

  it("AC6: says so when the user has every new topic", async () => {
    const { user } = setup([]);
    await user.click(section().getByRole("button", { name: "Add 2 new topics" }));
    expect(section().getByText("You have all the new topics.")).toBeInTheDocument();
    expect(section().queryByRole("button")).not.toBeInTheDocument();
  });

  it("AC6: shows no section when the feed is empty", () => {
    setup([mine], []);
    expect(screen.queryByRole("region", { name: "New topics" })).not.toBeInTheDocument();
  });

  it("AC7: old saved data is not changed until the button is clicked", () => {
    const old = [{ id: "t1", title: "Old topic", category: "Coding", createdAt: T0 }];
    const { storage } = setup(old);
    expect(storage.getItem(STORAGE_KEY)).toBe(JSON.stringify(old));
  });
});
