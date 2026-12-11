import "./style.css";
import { createReminderStore } from "./store";
import { startScheduler } from "./scheduler";
import { deliver, requestPermission } from "./notifications";
import {
  render,
  showBanner,
  onSubmit,
  onListClick,
  resetForm,
  showFieldError,
  titleInput,
  dueInput,
} from "./ui";

const store = createReminderStore();

function bannerMessage(): string | null {
  if (store.persistFailed) {
    return "⚠ Reminders will not survive a refresh because browser storage is unavailable in this session.";
  }
  return null;
}

function refreshBanner(): void {
  const message = bannerMessage();
  if (message) showBanner(message);
}

// One notification attempt per reminder: system notification when allowed,
// otherwise the in-page banner — the schedule never stalls on permission.
startScheduler(store, (reminder) => deliver(reminder, (title) => showBanner(`🔔 ${title} is due now`)));

onSubmit(() => {
  const title = titleInput.value;
  const dueRaw = dueInput.value;

  if (title.trim().length === 0) {
    showFieldError("title", "A title is required.");
    return;
  }
  if (dueRaw.length === 0) {
    showFieldError("due", "A due time is required.");
    return;
  }
  const dueAt = new Date(dueRaw).getTime();
  if (!Number.isFinite(dueAt)) {
    showFieldError("due", "Enter a valid date and time.");
    return;
  }

  store.add(title, dueAt);
  refreshBanner();
  void requestPermission();
  resetForm();
});

onListClick((id) => {
  store.markDone(id);
  refreshBanner();
});

store.subscribe(render);
render(store.list());
