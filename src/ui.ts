import type { Reminder } from "./types";

const list = document.getElementById("reminder-list") as HTMLUListElement;
const emptyState = document.getElementById("empty-state") as HTMLParagraphElement;
const form = document.getElementById("reminder-form") as HTMLFormElement;
const titleInput = document.getElementById("title") as HTMLInputElement;
const dueInput = document.getElementById("due") as HTMLInputElement;
const titleError = document.getElementById("title-error") as HTMLParagraphElement;
const dueError = document.getElementById("due-error") as HTMLParagraphElement;
const banner = document.getElementById("banner") as HTMLDivElement;

export function showBanner(message: string): void {
  banner.textContent = message;
  banner.classList.remove("hidden");
}

export function showFieldError(input: "title" | "due", message: string): void {
  const el = input === "title" ? titleError : dueError;
  el.textContent = message;
  el.classList.remove("hidden");
}

export function clearFieldErrors(): void {
  titleError.classList.add("hidden");
  dueError.classList.add("hidden");
}

/** Pure: "in 5 min" for the future, "5 min ago" for the past. */
export function formatDueLabel(dueAt: number, now: number): string {
  const diffMin = Math.round((dueAt - now) / 60_000);
  if (diffMin === 0) return "due now";
  if (diffMin < 0) return `${formatSpan(-diffMin)} ago`;
  return `in ${formatSpan(diffMin)}`;
}

function formatSpan(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} hr` : `${Math.round(hours / 24)} d`;
}

export function formatDueTime(dueAt: number): string {
  return new Date(dueAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function render(reminders: Reminder[]): void {
  emptyState.classList.toggle("hidden", reminders.length > 0);
  list.replaceChildren(
    ...reminders.map((reminder) => renderRow(reminder, Date.now())),
  );
}

export function renderRow(reminder: Reminder, now: number): HTMLLIElement {
  const row = document.createElement("li");
  row.className = `reminder-row${reminder.completed ? " completed" : ""}`;
  row.dataset.id = reminder.id;

  const title = document.createElement("span");
  title.className = "reminder-title";
  title.textContent = reminder.title;

  const due = document.createElement("span");
  due.className = "reminder-due";
  due.textContent = formatDueTime(reminder.dueAt);

  const relative = document.createElement("span");
  relative.className = "reminder-relative";
  relative.textContent = formatDueLabel(reminder.dueAt, now);

  const overdue = document.createElement("span");
  overdue.className = "badge overdue-badge";
  overdue.textContent = "Overdue";
  if (reminder.completed || reminder.dueAt > now) overdue.classList.add("hidden");

  const markDone = document.createElement("button");
  markDone.type = "button";
  markDone.className = "mark-done";
  markDone.textContent = reminder.completed ? "Done" : "Mark done";
  markDone.disabled = reminder.completed;
  markDone.dataset.action = "mark-done";

  row.append(title, due, relative, overdue, markDone);
  return row;
}

export function onSubmit(handler: () => void): void {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    handler();
  });
}

export function onListClick(handler: (id: string) => void): void {
  list.addEventListener("click", (event) => {
    const target = event.target as HTMLElement;
    if (target.dataset.action !== "mark-done") return;
    const row = target.closest("li");
    if (row?.dataset.id) handler(row.dataset.id);
  });
}

export function resetForm(): void {
  form.reset();
  clearFieldErrors();
}

export { titleInput, dueInput };
