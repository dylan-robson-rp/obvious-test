import type { Reminder } from "./types";
import type { ReminderStore } from "./store";

export const TICK_INTERVAL_MS = 15_000;

/** Pure: reminders that are due, unnotified, and not completed. */
export function findDue(reminders: Reminder[], now: number): Reminder[] {
  return reminders.filter(
    (r) => !r.completed && r.notifiedAt === null && r.dueAt <= now,
  );
}

/**
 * Runs the scheduler loop: an immediate check, a 15 s tick, and a check on
 * visibilitychange so a backgrounded tab catches up when it returns.
 * Calls notify for each due reminder, then marks it notified so a refresh
 * or a slow tick never double-fires. Returns a stop function.
 */
export function startScheduler(
  store: ReminderStore,
  notify: (reminder: Reminder) => void,
  intervalMs: number = TICK_INTERVAL_MS,
): () => void {
  const check = (): void => {
    const now = Date.now();
    for (const reminder of findDue(store.list(), now)) {
      notify(reminder);
      store.markNotified(reminder.id, now);
    }
  };

  check();
  const timer = setInterval(check, intervalMs);
  document.addEventListener("visibilitychange", check);

  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
}
