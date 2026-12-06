import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";
import type { Topic } from "../src/topics/schema";
import { STORAGE_KEY, loadTopics } from "../src/topics/storage";
import { NO_REVIEW, fixedClock, memoryStorage } from "./helpers";

const T0 = "2026-01-01T00:00:00.000Z";
const NOW = "2026-01-05T09:00:00.000Z";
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

function setup(initial: unknown) {
  const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify(initial) });
  const user = userEvent.setup();
  render(<App storage={storage} now={fixedClock(NOW)} />);
  return { storage, user };
}

const dueRegion = () => screen.getByRole("region", { name: "Due today" });

describe("review UI", () => {
  it("AC1: rating a topic via Review <title> and Rate <title> saves the review", async () => {
    const { storage, user } = setup([mk("a", "Alpha")]);
    await user.click(screen.getByRole("button", { name: "Review Alpha" }));
    const group = within(screen.getByRole("group", { name: "Rate Alpha" }));
    await user.click(group.getByRole("button", { name: "Easy" }));
    expect(loadTopics(storage)).toEqual([
      mk("a", "Alpha", {
        status: "learning",
        confidence: 5,
        reviewCount: 1,
        intervalDays: 7,
        lastReviewedAt: NOW,
        nextReviewOn: "2026-01-12",
        updatedAt: NOW,
      }),
    ]);
    expect(screen.queryByRole("group", { name: "Rate Alpha" })).not.toBeInTheDocument();
  });

  it("AC1: the rating group offers Again, Hard, Good and Easy", async () => {
    const { user } = setup([mk("a", "Alpha")]);
    await user.click(screen.getByRole("button", { name: "Review Alpha" }));
    const group = within(screen.getByRole("group", { name: "Rate Alpha" }));
    for (const name of ["Again", "Hard", "Good", "Easy"]) {
      expect(group.getByRole("button", { name })).toBeInTheDocument();
    }
  });

  it("AC4: Due today lists due topics most overdue first with a count", () => {
    setup([
      mk("a", "Alpha", { nextReviewOn: "2026-01-05", intervalDays: 3 }),
      mk("b", "Beta", { nextReviewOn: "2026-01-02", intervalDays: 3 }),
      mk("c", "Gamma", { nextReviewOn: "2026-01-09", intervalDays: 3 }),
      mk("d", "Delta"),
    ]);
    const region = within(dueRegion());
    expect(region.getByRole("heading", { name: "Due today" })).toBeInTheDocument();
    expect(region.getByText("2 due")).toBeInTheDocument();
    const rows = within(region.getByRole("list", { name: "Due topics" })).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Beta");
    expect(rows[1]).toHaveTextContent("Alpha");
    expect(region.queryByText("Nothing due today.")).not.toBeInTheDocument();
  });

  it("AC5: Due today shows Nothing due today. when nothing is due", () => {
    setup([mk("a", "Alpha", { nextReviewOn: "2026-01-09", intervalDays: 3 }), mk("b", "Beta")]);
    const region = within(dueRegion());
    expect(region.getByText("Nothing due today.")).toBeInTheDocument();
    expect(region.queryByRole("list", { name: "Due topics" })).not.toBeInTheDocument();
  });

  it("AC5: Due today shows Nothing due today. with no topics", () => {
    setup([]);
    expect(within(dueRegion()).getByText("Nothing due today.")).toBeInTheDocument();
  });

  it("AC6: reviewing a due topic with Good removes it from Due today and shows its next review", async () => {
    const { user } = setup([mk("a", "Alpha", { nextReviewOn: "2026-01-05", intervalDays: 3, reviewCount: 1 })]);
    expect(within(dueRegion()).getByText("1 due")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Review Alpha" }));
    await user.click(within(screen.getByRole("group", { name: "Rate Alpha" })).getByRole("button", { name: "Good" }));
    expect(within(dueRegion()).getByText("Nothing due today.")).toBeInTheDocument();
    const item = within(screen.getByRole("list", { name: "Topics" })).getByRole("listitem");
    expect(item).toHaveTextContent("Next review: 2026-01-13");
  });

  it("AC6: never-reviewed topics show Not reviewed yet", () => {
    setup([mk("a", "Alpha")]);
    const item = within(screen.getByRole("list", { name: "Topics" })).getByRole("listitem");
    expect(item).toHaveTextContent("Not reviewed yet");
  });

  it("AC7: TASK-001 data loads with nothing due", () => {
    setup([{ id: "t1", title: "Old", category: "Coding", status: "todo", confidence: 0, notes: "", createdAt: T0, updatedAt: T0 }]);
    expect(within(dueRegion()).getByText("Nothing due today.")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Topics" })).toHaveTextContent("Not reviewed yet");
  });
});
