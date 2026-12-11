import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findDue, startScheduler, TICK_INTERVAL_MS } from "./scheduler";
import { createReminderStore, type ReminderStore } from "./store";
import { deliver } from "./notifications";
import type { Reminder } from "./types";

let store: ReminderStore;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  store = createReminderStore();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function makeReminder(overrides: Partial<Reminder> = {}): Reminder {
  return {
    id: "r1",
    title: "Test reminder",
    dueAt: Date.now() - 1_000, // already due
    completed: false,
    notifiedAt: null,
    createdAt: Date.now(),
    ...overrides,
  };
}

describe("findDue", () => {
  it("selects only uncompleted, unnotified, due reminders", () => {
    const reminders = [
      makeReminder({ id: "due" }),
      makeReminder({ id: "future", dueAt: Date.now() + 60_000 }),
      makeReminder({ id: "done", completed: true }),
      makeReminder({ id: "notified", notifiedAt: Date.now() }),
    ];
    expect(findDue(reminders, Date.now()).map((r) => r.id)).toEqual(["due"]);
  });
});

describe("startScheduler", () => {
  it("fires exactly one notification when a reminder becomes due and never re-fires", () => {
    const dueAt = Date.now() + 30_000;
    store.add("Tea", dueAt);
    const notify = vi.fn();

    const stop = startScheduler(store, notify);
    expect(notify).not.toHaveBeenCalled(); // not due yet

    vi.advanceTimersByTime(TICK_INTERVAL_MS); // 15 s: still 15 s short
    expect(notify).not.toHaveBeenCalled();

    vi.advanceTimersByTime(TICK_INTERVAL_MS); // 30 s: now due
    expect(notify).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(TICK_INTERVAL_MS * 4); // subsequent ticks
    expect(notify).toHaveBeenCalledTimes(1); // no double-fire
    expect(store.list()[0].notifiedAt).not.toBeNull();
    stop();
  });

  it("does not notify completed reminders", () => {
    const reminder = store.add("Laundry", Date.now() - 5_000);
    store.markDone(reminder.id);
    const notify = vi.fn();

    const stop = startScheduler(store, notify);
    expect(notify).not.toHaveBeenCalled();
    stop();
  });

  it("does not re-notify already-notified reminders after a reload", () => {
    const reminder = store.add("Stretch", Date.now() - 5_000);
    store.markNotified(reminder.id, Date.now());
    const reloaded = createReminderStore();
    const notify = vi.fn();

    const stop = startScheduler(reloaded, notify);
    expect(notify).not.toHaveBeenCalled();
    stop();
  });

  it("marks a reminder notified even when permission is denied", () => {
    // Simulate a denied browser: no Notification API, so deliver degrades to a banner.
    vi.stubGlobal("Notification", undefined);
    const banners: string[] = [];
    const notify = (reminder: Reminder): void => {
      deliver(reminder, (title) => banners.push(title));
    };

    store.add("Denied reminder", Date.now() - 5_000);
    const stop = startScheduler(store, notify);

    expect(banners).toEqual(["Denied reminder"]); // in-page banner fallback
    expect(store.list()[0].notifiedAt).not.toBeNull(); // schedule still advances
    stop();
  });

  it("notifies on start for reminders that fell due while the tab was closed", () => {
    store.add("Overdue on load", Date.now() - 90_000);
    const notify = vi.fn();

    const stop = startScheduler(store, notify);
    expect(notify).toHaveBeenCalledTimes(1); // immediate first check, no waiting for a tick
    stop();
  });

  it("stops checking after the returned stop function is called", () => {
    const notify = vi.fn();
    const stop = startScheduler(store, notify);
    stop();

    vi.advanceTimersByTime(TICK_INTERVAL_MS * 3);
    expect(notify).not.toHaveBeenCalled();
  });
});
