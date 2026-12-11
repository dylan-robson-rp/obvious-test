import type { Reminder } from "./types";

export const STORAGE_KEY = "reminders.v1";

export interface ReminderStore {
  /** All reminders, sorted by dueAt ascending with completed rows last. */
  list(): Reminder[];
  /** Creates a reminder. Throws on an empty or whitespace-only title. */
  add(title: string, dueAt: number): Reminder;
  /** Marks a reminder done; unknown ids return undefined without throwing. */
  markDone(id: string): Reminder | undefined;
  /** Records that a notification fired for a reminder; idempotent. */
  markNotified(id: string, at: number): Reminder | undefined;
  subscribe(fn: (reminders: Reminder[]) => void): () => void;
  /** False when the last write to storage failed (private mode, quota). */
  readonly persistFailed: boolean;
}

export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function validateTitle(title: string): string {
  const trimmed = title.trim();
  if (trimmed.length === 0) {
    throw new Error("Reminder title must not be empty");
  }
  return trimmed;
}

export function compareReminders(a: Reminder, b: Reminder): number {
  if (a.completed !== b.completed) {
    return a.completed ? 1 : -1; // completed rows sort last
  }
  return a.dueAt - b.dueAt;
}

function isReminder(value: unknown): value is Reminder {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    r.id.length > 0 &&
    typeof r.title === "string" &&
    r.title.trim().length > 0 &&
    typeof r.dueAt === "number" &&
    Number.isFinite(r.dueAt) &&
    typeof r.completed === "boolean" &&
    (r.notifiedAt === null || typeof r.notifiedAt === "number") &&
    typeof r.createdAt === "number"
  );
}

/** Pure: parses a stored payload. Corrupt or malformed data loads as an empty list, never a crash. */
export function parseReminders(raw: string | null): Reminder[] {
  if (raw === null) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return []; // corrupt JSON under the storage key: treat as empty
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.filter(isReminder);
}

function load(storage: Storage): Reminder[] {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return []; // storage unreadable (private mode): run in memory
  }
  return parseReminders(raw);
}

export function createReminderStore(storage: Storage = window.localStorage): ReminderStore {
  let reminders: Reminder[] = load(storage);
  let persistFailed = false;
  const subscribers = new Set<(reminders: Reminder[]) => void>();

  function persist(): void {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(reminders));
      persistFailed = false;
    } catch {
      // Storage unavailable or over quota: keep working in memory and let the UI warn.
      persistFailed = true;
    }
    emit();
  }

  function emit(): void {
    const snapshot = list();
    for (const fn of subscribers) fn(snapshot);
  }

  function list(): Reminder[] {
    return [...reminders].sort(compareReminders);
  }

  return {
    get persistFailed(): boolean {
      return persistFailed;
    },
    list,

    add(title: string, dueAt: number): Reminder {
      const trimmed = validateTitle(title);
      if (!Number.isFinite(dueAt)) {
        throw new Error("Reminder due time must be a valid number");
      }
      const reminder: Reminder = {
        id: newId(),
        title: trimmed,
        dueAt,
        completed: false,
        notifiedAt: null,
        createdAt: Date.now(),
      };
      reminders = [...reminders, reminder];
      persist();
      return reminder;
    },

    markDone(id: string): Reminder | undefined {
      return mutate(id, (r) => ({ ...r, completed: true }));
    },

    markNotified(id: string, at: number): Reminder | undefined {
      return mutate(id, (r) => (r.notifiedAt === null ? { ...r, notifiedAt: at } : r));
    },

    subscribe(fn: (reminders: Reminder[]) => void): () => void {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
  };

  function mutate(id: string, change: (r: Reminder) => Reminder): Reminder | undefined {
    const index = reminders.findIndex((r) => r.id === id);
    if (index === -1) return undefined;
    const updated = change(reminders[index]);
    if (updated === reminders[index]) return undefined; // no-op change (e.g. already notified)
    reminders = reminders.map((r, i) => (i === index ? updated : r));
    persist();
    return updated;
  }
}
