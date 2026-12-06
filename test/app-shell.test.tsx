import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";
import { systemClock } from "../src/clock";
import { STORAGE_KEY, loadTopics, saveTopics } from "../src/topics/storage";
import { NO_REVIEW, fixedClock, memoryStorage } from "./helpers";

const scaffoldTopic = { id: "t1", title: "Design a rate limiter", category: "System design", createdAt: "2026-01-01T00:00:00.000Z" } as const;
const topic = { ...scaffoldTopic, status: "todo", confidence: 0, notes: "", updatedAt: scaffoldTopic.createdAt, ...NO_REVIEW } as const;

describe("app shell", () => {
  it("shows the title and an empty state with a saved empty list", () => {
    render(<App storage={memoryStorage({ [STORAGE_KEY]: "[]" })} now={fixedClock()} />);
    expect(screen.getByRole("heading", { name: "FDE Tracker" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("No topics yet.");
  });

  it("lists saved topics", () => {
    const storage = memoryStorage();
    saveTopics(storage, [topic]);
    render(<App storage={storage} now={fixedClock()} />);
    expect(screen.getByRole("list", { name: "Topics" })).toHaveTextContent("Design a rate limiter");
  });
});

describe("topic storage", () => {
  it("round-trips topics", () => {
    const storage = memoryStorage();
    saveTopics(storage, [topic]);
    expect(loadTopics(storage)).toEqual([topic]);
  });

  it("fills defaults when loading a scaffold-shape topic", () => {
    const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify([scaffoldTopic]) });
    expect(loadTopics(storage)).toEqual([{ ...scaffoldTopic, status: "todo", confidence: 0, notes: "", updatedAt: scaffoldTopic.createdAt, ...NO_REVIEW }]);
  });

  it.each([["not json"], ['[{"id":""}]'], ['{"a":1}']])("treats corrupt data %s as empty", (raw) => {
    expect(loadTopics(memoryStorage({ [STORAGE_KEY]: raw }))).toEqual([]);
  });
});

describe("system clock", () => {
  it("returns a real Date", () => {
    expect(systemClock()).toBeInstanceOf(Date);
  });
});
