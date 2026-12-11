export interface Reminder {
  id: string; // crypto.randomUUID() (with a fallback for environments lacking it)
  title: string; // non-empty after trim
  dueAt: number; // epoch ms, compared against Date.now()
  completed: boolean; // user action only
  notifiedAt: number | null; // set once a notification has fired; prevents repeats
  createdAt: number;
}
