import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";
import type { Topic } from "../src/topics/schema";
import { STORAGE_KEY, loadTopics } from "../src/topics/storage";
import { NO_REVIEW, fixedClock, memoryStorage } from "./helpers";

const T0 = "2026-01-01T00:00:00.000Z";
const full = (id: string, title: string, category: Topic["category"] = "Coding"): Topic => ({
  id,
  title,
  category,
  status: "todo",
  confidence: 0,
  notes: "",
  createdAt: T0,
  updatedAt: T0,
  ...NO_REVIEW,
});

function counter() {
  let n = 0;
  return () => `id-${++n}`;
}

function setup(initial?: unknown) {
  const storage = memoryStorage(initial === undefined ? {} : { [STORAGE_KEY]: JSON.stringify(initial) });
  const clock = fixedClock();
  const user = userEvent.setup();
  render(<App storage={storage} now={clock} newId={counter()} />);
  return { storage, clock, user };
}

const at = <T,>(arr: T[], i: number): T => {
  const v = arr[i];
  if (v === undefined) throw new Error(`missing item at index ${String(i)}`);
  return v;
};
const items = () => within(screen.getByRole("list", { name: "Topics" })).getAllByRole("listitem");

describe("starter pack", () => {
  it("AC1: seeds and saves the starter pack when nothing is saved", () => {
    const { storage } = setup();
    const rendered = items();
    expect(rendered.length).toBeGreaterThanOrEqual(14);
    const saved = loadTopics(storage);
    expect(saved.length).toBe(rendered.length);
    rendered.forEach((li, i) => {
      expect(li).toHaveTextContent(at(saved, i).title);
    });
  });

  it("AC2: shows the empty state for a saved empty list and does not re-seed", () => {
    const { storage } = setup([]);
    expect(screen.getByRole("status")).toHaveTextContent("No topics yet.");
    expect(storage.getItem(STORAGE_KEY)).toBe("[]");
  });

  it("AC8: loads scaffold-shape topics with defaults and no starter pack", () => {
    const scaffold = { id: "t1", title: "Old topic", category: "Coding", createdAt: T0 };
    const { storage } = setup([scaffold]);
    expect(items()).toHaveLength(1);
    expect(items()[0]).toHaveTextContent("Old topic");
    expect(loadTopics(storage)).toEqual([{ ...scaffold, status: "todo", confidence: 0, notes: "", updatedAt: T0, ...NO_REVIEW }]);
  });
});

describe("add topic", () => {
  it("AC3: adds a topic with defaults, clock timestamps and injected id", async () => {
    const { storage, user } = setup([]);
    const form = within(screen.getByRole("form", { name: "New topic" }));
    await user.type(form.getByRole("textbox", { name: "Title" }), "Learn Rust");
    await user.selectOptions(form.getByRole("combobox", { name: "Category" }), "Data and SQL");
    await user.click(form.getByRole("button", { name: "Add topic" }));
    expect(items()).toHaveLength(1);
    expect(items()[0]).toHaveTextContent("Learn Rust");
    expect(loadTopics(storage)).toEqual([
      {
        id: "id-1",
        title: "Learn Rust",
        category: "Data and SQL",
        status: "todo",
        confidence: 0,
        notes: "",
        createdAt: "2026-01-05T09:00:00.000Z",
        updatedAt: "2026-01-05T09:00:00.000Z",
        ...NO_REVIEW,
      },
    ]);
  });

  it("AC4: rejects a blank title on add", async () => {
    const { storage, user } = setup([full("a", "Alpha")]);
    const before = storage.getItem(STORAGE_KEY);
    const form = within(screen.getByRole("form", { name: "New topic" }));
    await user.type(form.getByRole("textbox", { name: "Title" }), "   ");
    await user.click(form.getByRole("button", { name: "Add topic" }));
    expect(form.getByRole("alert")).toHaveTextContent("Title is required");
    expect(items()).toHaveLength(1);
    expect(storage.getItem(STORAGE_KEY)).toBe(before);
  });
});

describe("edit topic", () => {
  it("AC5: edits all fields and saves with a new updatedAt", async () => {
    const { storage, clock, user } = setup([full("a", "Alpha"), full("b", "Beta", "Behavioral")]);
    await user.click(within(at(items(), 0)).getByRole("button", { name: "Edit" }));
    const form = within(screen.getByRole("form", { name: "Edit topic" }));
    const title = form.getByRole("textbox", { name: "Title" });
    await user.clear(title);
    await user.type(title, "Alpha 2");
    await user.selectOptions(form.getByRole("combobox", { name: "Category" }), "System design");
    await user.selectOptions(form.getByRole("combobox", { name: "Status" }), "learning");
    await user.selectOptions(form.getByRole("combobox", { name: "Confidence" }), "4");
    await user.type(form.getByRole("textbox", { name: "Notes" }), "some notes");
    clock.set("2026-02-01T12:00:00.000Z");
    await user.click(form.getByRole("button", { name: "Save" }));
    expect(screen.queryByRole("form", { name: "Edit topic" })).not.toBeInTheDocument();
    expect(items()[0]).toHaveTextContent("Alpha 2");
    expect(items()[0]).toHaveTextContent("some notes");
    expect(loadTopics(storage)).toEqual([
      {
        id: "a",
        title: "Alpha 2",
        category: "System design",
        status: "learning",
        confidence: 4,
        notes: "some notes",
        createdAt: T0,
        updatedAt: "2026-02-01T12:00:00.000Z",
        ...NO_REVIEW,
      },
      full("b", "Beta", "Behavioral"),
    ]);
  });

  it("AC6: cancel discards edits", async () => {
    const { storage, user } = setup([full("a", "Alpha")]);
    const before = storage.getItem(STORAGE_KEY);
    await user.click(within(at(items(), 0)).getByRole("button", { name: "Edit" }));
    const form = within(screen.getByRole("form", { name: "Edit topic" }));
    await user.type(form.getByRole("textbox", { name: "Title" }), " changed");
    await user.click(form.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("form", { name: "Edit topic" })).not.toBeInTheDocument();
    expect(items()[0]).toHaveTextContent("Alpha");
    expect(items()[0]).not.toHaveTextContent("changed");
    expect(storage.getItem(STORAGE_KEY)).toBe(before);
  });

  it("AC6: saving a blank edited title shows Title is required and saves nothing", async () => {
    const { storage, user } = setup([full("a", "Alpha")]);
    const before = storage.getItem(STORAGE_KEY);
    await user.click(within(at(items(), 0)).getByRole("button", { name: "Edit" }));
    const form = within(screen.getByRole("form", { name: "Edit topic" }));
    await user.clear(form.getByRole("textbox", { name: "Title" }));
    await user.click(form.getByRole("button", { name: "Save" }));
    expect(form.getByRole("alert")).toHaveTextContent("Title is required");
    expect(screen.getByRole("form", { name: "Edit topic" })).toBeInTheDocument();
    expect(storage.getItem(STORAGE_KEY)).toBe(before);
  });
});

describe("delete topic", () => {
  it("AC7: deletes a topic from the list and storage", async () => {
    const { storage, user } = setup([full("a", "Alpha"), full("b", "Beta")]);
    await user.click(screen.getByRole("button", { name: "Delete Alpha" }));
    expect(items()).toHaveLength(1);
    expect(items()[0]).toHaveTextContent("Beta");
    expect(loadTopics(storage)).toEqual([full("b", "Beta")]);
  });
});
