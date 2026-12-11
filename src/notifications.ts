import type { Reminder } from "./types";

export type PermissionState = "unsupported" | NotificationPermission;

/** Reads the current permission state; "unsupported" when the API is missing. */
export function permissionState(): PermissionState {
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

/** Requests permission (no-op when unsupported or already decided). */
export async function requestPermission(): Promise<PermissionState> {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission !== "default") return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    // Safari throws when requestPermission is called outside a user gesture.
    return "denied";
  }
}

/** Pure: whether a system notification can be shown right now. */
export function canNotify(state: PermissionState): boolean {
  return state === "granted";
}

/**
 * Delivers one notification for a reminder. Falls back to an in-page banner
 * when permission is denied or the API is unavailable. Returns true only
 * when a system notification was shown.
 */
export function deliver(
  reminder: Reminder,
  showBanner: (title: string) => void,
): boolean {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") {
    showBanner(reminder.title);
    return false;
  }
  try {
    new Notification(reminder.title, {
      body: "Reminder is due",
      tag: reminder.id, // one notification per reminder, replaces stale duplicates
    });
    return true;
  } catch {
    showBanner(reminder.title);
    return false;
  }
}
