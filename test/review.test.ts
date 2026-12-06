import { describe, expect, it } from "vitest";
import type { Rating, Topic } from "../src/topics/schema";
import { STORAGE_KEY, loadTopics } from "../src/topics/storage";
import { addDays, dueTopics, nextInterval, reviewTopic, todayUtc } from "../src/topics/store";
import { NO_REVIEW, memoryStorage } from "./helpers";

const NOW = "2026-01-05T09:00:00.000Z";
const T0 = "2026-01-01T00:00:00.000Z";
const base: Topic = {
  id: "a",
  title: "Alpha",
  category: "Coding",
  status: "todo",
  confidence: 0,
  notes: "",
  createdAt: T0,
  updatedAt: T0,
  ...NO_REVIEW,
};
const other: Topic = { ...base, id: "b", title: "Beta" };
const mk = (over: Partial<Topic>): Topic => ({ ...base, ...over });
const only = (topics: Topic[]): Topic => {
  const t = topics[0];
  if (t === undefined) throw new Error("no topic");
  return t;
};

describe("review scheduling", () => {
  it("AC1: reviewTopic sets lastReviewedAt, increments reviewCount and schedules nextReviewOn", () => {
    const input = [base, other];
    const out = reviewTopic(input, "a", "Good", NOW);
    expect(out).toEqual([
      {
        ...base,
        status: "learning",
        confidence: 4,
        reviewCount: 1,
        intervalDays: 3,
        lastReviewedAt: NOW,
        nextReviewOn: "2026-01-08",
        updatedAt: NOW,
      },
      other,
    ]);
    expect(input).toEqual([base, other]);
    expect(out).not.toBe(input);
  });

  it("AC1: addDays rolls over month and year boundaries", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2026-01-30", 3)).toBe("2026-02-02");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-01-05", 0)).toBe("2026-01-05");
  });

  it("AC1: todayUtc uses the UTC date of the clock", () => {
    expect(todayUtc("2026-01-05T23:30:00.000Z")).toBe("2026-01-05");
    expect(todayUtc("2026-01-05T00:00:00.000Z")).toBe("2026-01-05");
  });

  it("AC1: reviewTopic with an unknown id returns the topics unchanged", () => {
    const input = [base];
    const out = reviewTopic(input, "zzz", "Good", NOW);
    expect(out).toEqual([base]);
    expect(out).not.toBe(input);
  });

  it("AC1: a second review increments reviewCount and uses the previous interval", () => {
    const first = reviewTopic([base], "a", "Good", NOW);
    const second = only(reviewTopic(first, "a", "Good", "2026-01-08T09:00:00.000Z"));
    expect(second).toMatchObject({ reviewCount: 2, intervalDays: 8, nextReviewOn: "2026-01-16" });
  });
});

describe("nextInterval", () => {
  it.each<[number, Rating, number]>([
    [0, "Good", 3],
    [1, "Good", 3],
    [3, "Good", 8],
    [8, "Good", 20],
    [0, "Easy", 7],
    [7, "Easy", 28],
    [0, "Hard", 1],
    [5, "Hard", 6],
    [2, "Hard", 2],
    [30, "Again", 1],
    [100, "Good", 180],
    [180, "Easy", 180],
    [180, "Good", 180],
  ])("AC2: nextInterval(%i, %s) is %i", (prev, rating, expected) => {
    expect(nextInterval(prev, rating)).toBe(expected);
  });
});

describe("review status and confidence", () => {
  it("AC3: review sets confidence 1/2/4/5 for Again/Hard/Good/Easy", () => {
    const ratings: [Rating, number][] = [
      ["Again", 1],
      ["Hard", 2],
      ["Good", 4],
      ["Easy", 5],
    ];
    for (const [rating, confidence] of ratings) {
      expect(only(reviewTopic([base], "a", rating, NOW)).confidence).toBe(confidence);
    }
  });

  it("AC3: Again and Hard set status learning", () => {
    for (const rating of ["Again", "Hard"] as const) {
      for (const status of ["todo", "learning", "confident"] as const) {
        expect(only(reviewTopic([mk({ status })], "a", rating, NOW)).status).toBe("learning");
      }
    }
  });

  it("AC3: Good on a todo topic sets learning", () => {
    expect(only(reviewTopic([base], "a", "Good", NOW)).status).toBe("learning");
  });

  it("AC3: Easy with a new interval of at least 21 days sets confident", () => {
    const t = mk({ intervalDays: 7, reviewCount: 1, status: "learning" });
    expect(only(reviewTopic([t], "a", "Easy", NOW))).toMatchObject({ intervalDays: 28, status: "confident" });
    const todo = mk({ intervalDays: 7 });
    expect(only(reviewTopic([todo], "a", "Easy", NOW)).status).toBe("confident");
  });

  it("AC3: Easy below 21 days does not set confident", () => {
    expect(only(reviewTopic([base], "a", "Easy", NOW))).toMatchObject({ intervalDays: 7, status: "learning" });
  });

  it("AC3: Good keeps a confident topic confident", () => {
    expect(only(reviewTopic([mk({ status: "confident", intervalDays: 10 })], "a", "Good", NOW)).status).toBe("confident");
  });

  it("AC3: Good keeps a learning topic learning", () => {
    expect(only(reviewTopic([mk({ status: "learning" })], "a", "Good", NOW)).status).toBe("learning");
  });
});

describe("dueTopics", () => {
  it("AC4: dueTopics returns topics due on or before today, most overdue first, ties by title", () => {
    const topics = [
      mk({ id: "1", title: "Zeta", nextReviewOn: "2026-01-05" }),
      mk({ id: "2", title: "Beta", nextReviewOn: "2026-01-05" }),
      mk({ id: "3", title: "Omega", nextReviewOn: "2026-01-01" }),
      mk({ id: "4", title: "Tomorrow", nextReviewOn: "2026-01-06" }),
      mk({ id: "5", title: "Never", nextReviewOn: null }),
      mk({ id: "6", title: "Alpha", nextReviewOn: "2026-01-04" }),
    ];
    const copy = [...topics];
    const out = dueTopics(topics, NOW);
    expect(out.map((t) => t.title)).toEqual(["Omega", "Alpha", "Beta", "Zeta"]);
    expect(topics).toEqual(copy);
  });

  it("AC5: dueTopics is empty when nothing is due", () => {
    const topics = [mk({ nextReviewOn: "2026-01-06" }), mk({ id: "x", nextReviewOn: null })];
    expect(dueTopics(topics, NOW)).toEqual([]);
    expect(dueTopics([], NOW)).toEqual([]);
  });
});

describe("loading review data", () => {
  it("AC7: loads TASK-001 data with review defaults and nothing due", () => {
    const old = {
      id: "t1",
      title: "Old",
      category: "Coding",
      status: "learning",
      confidence: 3,
      notes: "n",
      createdAt: T0,
      updatedAt: T0,
    };
    const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify([old]) });
    const loaded = loadTopics(storage);
    expect(loaded).toEqual([{ ...old, ...NO_REVIEW }]);
    expect(dueTopics(loaded, NOW)).toEqual([]);
  });

  it.each(["2026/01/05", "05-01-2026", "tomorrow"])("AC8: invalid nextReviewOn %s loads as an empty list", (bad) => {
    const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify([{ ...base, nextReviewOn: bad }]) });
    expect(loadTopics(storage)).toEqual([]);
  });

  it("AC8: out-of-range intervalDays or negative reviewCount loads as an empty list", () => {
    for (const bad of [{ intervalDays: 181 }, { reviewCount: -1 }]) {
      const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify([{ ...base, ...bad }]) });
      expect(loadTopics(storage)).toEqual([]);
    }
  });
});
