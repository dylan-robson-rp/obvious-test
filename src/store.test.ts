import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  STORAGE_KEY,
  compareReminders,
  createReminderStore,
  parseReminders,
  type ReminderStore,
} from "./store";
import type { Reminder } from "./types";

let store: ReminderStore;

beforeEach(() => {
  localStorage.clear();
  store = createReminderStore();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("add", () => {
  it("stores a reminder and persists it for a fresh store instance", () => {
    const due = Date.now() + 60_000;
    store.add("Take out trash", due);

    const reloaded = createReminderStore();
    expect(reloaded.list()).toHaveLength(1);
    expect(reloaded.list()[0].title).toBe("Take out trash");
    expect(reloaded.list()[0].dueAt).toBe(due);
  });

  it("trims surrounding whitespace from the title", () => {
    const reminder = store.add("  Stretch  ", Date.now() + 1_000);
    expect(reminder.title).toBe("Stretch");
  });

  it("rejects empty and whitespace-only titles with a thrown error", () => {
    expect(() => store.add("", Date.now())).toThrow();
    expect(() => store.add("   ", Date.now())).toThrow();
    expect(store.list()).toHaveLength(0);
  });

  it("rejects a non-finite due time", () => {
    expect(() => store.add("Broken", Number.NaN)).toThrow();
  });

  it("creates an uncompleted, unnotified reminder with an id", () => {
    const reminder = store.add("Water plants", Date.now() + 5_000);
    expect(reminder.completed).toBe(false);
    expect(reminder.notifiedAt).toBeNull();
    expect(reminder.id.length).toBeGreaterThan(0);
  });
});

describe("markDone", () => {
  it("sets completed: true and persists across a reload", () => {
    const reminder = store.add("File taxes", Date.now() + 60_000);
    store.markDone(reminder.id);

    const reloaded = createReminderStore();
    expect(reloaded.list()[0].completed).toBe(true);
  });

  it("returns undefined for an unknown id without throwing", () => {
    expect(() => store.markDone("no-such-id")).not.toThrow();
    expect(store.markDone("no-such-id")).toBeUndefined();
  });
});

describe("markNotified", () => {
  it("sets notifiedAt once and is idempotent", () => {
    const reminder = store.add("Call bank", Date.now() + 60_000);
    store.markNotified(reminder.id, 1234);

    const reloaded = createReminderStore();
    expect(reloaded.list()[0].notifiedAt).toBe(1234);

    store.markNotified(reminder.id, 9999);
    expect(store.list()[0].notifiedAt).toBe(1234); // never overwritten
  });
});

describe("corrupt storage", () => {
  it("loads corrupt JSON as an empty list, not a crash", () => {
    localStorage.setItem(STORAGE_KEY, "{not valid json!!");
    const reloaded = createReminderStore();
    expect(reloaded.list()).toEqual([]);
  });

  it("drops entries that are not valid reminders instead of crashing", () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ id: "x", title: "" }, "junk", null]),
    );
    expect(createReminderStore().list()).toEqual([]);
  });

  it("parses null (missing) payloads as an empty list", () => {
    expect(parseReminders(null)).toEqual([]);
  });
});

describe("list sorting", () => {
  it("sorts by dueAt ascending with completed rows last", () => {
    const now = Date.now();
    store.add("second", now + 20_000);
    const first = store.add("first", now + 10_000);
    store.add("third", now + 30_000);
    store.markDone(first.id);

    expect(store.list().map((r) => r.title)).toEqual(["second", "third", "first"]);
  });
});

describe("subscribe", () => {
  it("notifies subscribers with the full list on mutation and supports unsubscribe", () => {
    const seen: number[] = [];
    const unsubscribe = store.subscribe((reminders) => seen.push(reminders.length));

    store.add("One", Date.now() + 1_000);
    store.add("Two", Date.now() + 2_000);
    unsubscribe();
    store.add("Three", Date.now() + 3_000);

    expect(seen).toEqual([1, 2]);
  });
});

describe("compareReminders", () => {
  it("is a pure sort usable outside the store", () => {
    const base = { completed: false, notifiedAt: null, createdAt: 0 };
    const a: Reminder = { id: "a", title: "a", dueAt: 100, ...base };
    const b: Reminder = { id: "b", title: "b", dueAt: 50, ...base };
    expect([a, b].sort(compareReminders).map((r) => r.id)).toEqual(["b", "a"]);
  });
});
