import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../src/App";
import { CATEGORIES, type Topic } from "../src/topics/schema";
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

const five: Topic[] = [
  mk("a", "Alpha", { category: "Coding", status: "todo", confidence: 1, notes: "Binary trees" }),
  mk("b", "Beta", { category: "System design", status: "learning", confidence: 2, notes: "CAP theorem" }),
  mk("c", "Gamma", { category: "Coding", status: "confident", confidence: 4, notes: "graphs" }),
  mk("d", "Delta", { category: "Coding", status: "learning", confidence: 3, notes: "alpha helper" }),
  mk("e", "Epsilon", { category: "Behavioral", status: "confident", confidence: 5 }),
];

function setup(initial: unknown, storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify(initial) })) {
  const user = userEvent.setup();
  const view = render(<App storage={storage} now={fixedClock(NOW)} />);
  return { storage, user, view };
}

const categoryFilter = () => screen.getByRole("combobox", { name: "Filter by category" });
const statusFilter = () => screen.getByRole("combobox", { name: "Filter by status" });
const searchBox = () => screen.getByRole("searchbox", { name: "Search topics" });
const progress = () => within(screen.getByRole("region", { name: "Progress" }));
const listItems = () => within(screen.getByRole("list", { name: "Topics" })).getAllByRole("listitem");
function expectShown(titles: string[]) {
  const items = listItems();
  expect(items).toHaveLength(titles.length);
  titles.forEach((title, i) => {
    expect(items[i]).toHaveTextContent(title);
  });
}
const itemFor = (title: string) => {
  const found = listItems().find((li) => li.textContent.includes(title));
  if (found === undefined) throw new Error(`No list item for ${title}`);
  return found;
};

describe("filter and progress UI", () => {
  it("AC1: Filter by category defaults to All categories and narrows the list", async () => {
    const { user } = setup(five);
    expect(categoryFilter()).toHaveDisplayValue("All categories");
    expectShown(["Alpha", "Beta", "Gamma", "Delta", "Epsilon"]);
    await user.selectOptions(categoryFilter(), "Coding");
    expectShown(["Alpha", "Gamma", "Delta"]);
    await user.selectOptions(categoryFilter(), "All categories");
    expect(listItems()).toHaveLength(5);
  });

  it("AC1: the category filter offers All categories and every category", () => {
    setup(five);
    const names = within(categoryFilter()).getAllByRole("option").map((o) => o.textContent);
    expect(names).toEqual(["All categories", ...CATEGORIES]);
  });

  it("AC2: Filter by status defaults to All statuses and narrows the list", async () => {
    const { user } = setup(five);
    expect(statusFilter()).toHaveDisplayValue("All statuses");
    const names = within(statusFilter()).getAllByRole("option").map((o) => o.textContent);
    expect(names).toEqual(["All statuses", "todo", "learning", "confident"]);
    await user.selectOptions(statusFilter(), "learning");
    expectShown(["Beta", "Delta"]);
    await user.selectOptions(statusFilter(), "confident");
    expectShown(["Gamma", "Epsilon"]);
  });

  it("AC3: Search topics narrows the list by title and notes", async () => {
    const { user } = setup(five);
    expect(searchBox()).toHaveValue("");
    await user.type(searchBox(), "  ALPHA ");
    expectShown(["Alpha", "Delta"]);
    await user.clear(searchBox());
    await user.type(searchBox(), "cap theorem");
    expectShown(["Beta"]);
  });

  it("AC4: combined filters show only matching topics and Showing n of total topics", async () => {
    const { user } = setup(five);
    expect(screen.getByText("Showing 5 of 5 topics")).toBeInTheDocument();
    await user.selectOptions(categoryFilter(), "Coding");
    await user.selectOptions(statusFilter(), "learning");
    await user.type(searchBox(), "alpha");
    expectShown(["Delta"]);
    expect(screen.getByText("Showing 1 of 5 topics")).toBeInTheDocument();
  });

  it("AC5: no matches shows No topics match your filters. and Clear filters restores defaults", async () => {
    const { user } = setup(five);
    await user.selectOptions(categoryFilter(), "Behavioral");
    await user.selectOptions(statusFilter(), "todo");
    await user.type(searchBox(), "zzz");
    expect(screen.getByText("No topics match your filters.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Topics" })).not.toBeInTheDocument();
    expect(screen.getByText("Showing 0 of 5 topics")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(categoryFilter()).toHaveDisplayValue("All categories");
    expect(statusFilter()).toHaveDisplayValue("All statuses");
    expect(searchBox()).toHaveValue("");
    expect(screen.queryByText("No topics match your filters.")).not.toBeInTheDocument();
    expect(listItems()).toHaveLength(5);
  });

  it("AC5: an empty saved list still shows No topics yet. and not the no-match message", () => {
    setup([]);
    expect(screen.getByRole("status")).toHaveTextContent("No topics yet.");
    expect(screen.queryByText("No topics match your filters.")).not.toBeInTheDocument();
  });

  it("AC6: Progress table shows the columns, rows and overall line", () => {
    setup(five);
    const region = progress();
    expect(region.getByRole("heading", { name: "Progress" })).toBeInTheDocument();
    const headers = region.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(["Category", "Topics", "Confident", "Avg confidence"]);
    const rows = region.getAllByRole("row");
    expect(rows).toHaveLength(1 + CATEGORIES.length);
    const body = rows.slice(1).map((r) => [
      within(r).getByRole("rowheader").textContent,
      ...within(r).getAllByRole("cell").map((c) => c.textContent),
    ]);
    expect(body).toEqual([
      ["Coding", "3", "1", "2.7"],
      ["System design", "1", "0", "2.0"],
      ["LLMs and agents", "0", "0", "-"],
      ["Data and SQL", "0", "0", "-"],
      ["Cloud and infra", "0", "0", "-"],
      ["Customer scenarios", "0", "0", "-"],
      ["Behavioral", "1", "1", "5.0"],
    ]);
    expect(region.getByText("2 of 5 topics confident (40%)")).toBeInTheDocument();
  });

  it("AC6: the overall line is 0 of 0 topics confident (0%) with no topics", () => {
    setup([]);
    expect(progress().getByText("0 of 0 topics confident (0%)")).toBeInTheDocument();
  });

  it("AC7: filters persist across add, edit, review and delete and the summary counts all topics", async () => {
    const three = [
      mk("a", "Alpha", { category: "Coding", status: "todo" }),
      mk("b", "Beta", { category: "System design", status: "learning", confidence: 2 }),
      mk("c", "Gamma", { category: "Coding", status: "confident", confidence: 4 }),
    ];
    const { user } = setup(three);
    expect(progress().getByText("1 of 3 topics confident (33%)")).toBeInTheDocument();
    await user.selectOptions(categoryFilter(), "Coding");
    expectShown(["Alpha", "Gamma"]);

    // add a topic in a hidden category
    const addForm = within(screen.getByRole("form", { name: "New topic" }));
    await user.type(addForm.getByRole("textbox", { name: "Title" }), "Zeta");
    await user.selectOptions(addForm.getByRole("combobox", { name: "Category" }), "Behavioral");
    await user.click(addForm.getByRole("button", { name: "Add topic" }));
    expect(categoryFilter()).toHaveDisplayValue("Coding");
    expectShown(["Alpha", "Gamma"]);
    expect(screen.getByText("Showing 2 of 4 topics")).toBeInTheDocument();
    expect(progress().getByText("1 of 4 topics confident (25%)")).toBeInTheDocument();

    // review Alpha
    await user.click(screen.getByRole("button", { name: "Review Alpha" }));
    await user.click(within(screen.getByRole("group", { name: "Rate Alpha" })).getByRole("button", { name: "Easy" }));
    expect(categoryFilter()).toHaveDisplayValue("Coding");
    expectShown(["Alpha", "Gamma"]);
    expect(progress().getByText("1 of 4 topics confident (25%)")).toBeInTheDocument();

    // edit Alpha to confident
    await user.click(within(itemFor("Alpha")).getByRole("button", { name: "Edit" }));
    const editForm = within(screen.getByRole("form", { name: "Edit topic" }));
    await user.selectOptions(editForm.getByRole("combobox", { name: "Status" }), "confident");
    await user.click(editForm.getByRole("button", { name: "Save" }));
    expect(categoryFilter()).toHaveDisplayValue("Coding");
    expectShown(["Alpha", "Gamma"]);
    expect(progress().getByText("2 of 4 topics confident (50%)")).toBeInTheDocument();

    // delete Gamma
    await user.click(screen.getByRole("button", { name: "Delete Gamma" }));
    expect(categoryFilter()).toHaveDisplayValue("Coding");
    expectShown(["Alpha"]);
    expect(screen.getByText("Showing 1 of 3 topics")).toBeInTheDocument();
    expect(progress().getByText("1 of 3 topics confident (33%)")).toBeInTheDocument();
  });

  it("AC8: filters reset to defaults after re-render with the same storage and topics are unchanged", async () => {
    const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify(five) });
    const { user, view } = setup(five, storage);
    const before = loadTopics(storage);
    await user.selectOptions(categoryFilter(), "Coding");
    await user.selectOptions(statusFilter(), "learning");
    await user.type(searchBox(), "alpha");
    expectShown(["Delta"]);
    view.unmount();

    render(<App storage={storage} now={fixedClock(NOW)} />);
    expect(categoryFilter()).toHaveDisplayValue("All categories");
    expect(statusFilter()).toHaveDisplayValue("All statuses");
    expect(searchBox()).toHaveValue("");
    expect(listItems()).toHaveLength(5);
    expect(loadTopics(storage)).toEqual(before);
  });
});
