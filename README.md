# Reminders

A single-page browser app for creating reminders, getting notified while the app
is open, marking them done, and keeping them across refreshes.

Reminders are stored in **this browser only** (localStorage, key `reminders.v1`)
— there is no backend, no accounts, and no cross-device sync. Notifications fire
**only while the app is open**: a 15-second check plus an immediate check on
load and when the tab becomes visible. A reminder that fell due while the tab
was closed shows an overdue badge and fires its notification once when the app
reopens. When browser notification permission is denied or unsupported, due
reminders surface as an in-page banner instead — the schedule never stalls.

## Development

```bash
npm install
npm run dev        # serves the app on http://localhost:5173
npm run typecheck  # tsc --noEmit
npm test           # vitest (jsdom)
npm run build      # production build to dist/
```

## Stack

Vite + TypeScript, no UI framework (the UI is one form and one list).
Vitest with jsdom for the store and scheduler tests. Minimal GitHub Actions CI
runs install, typecheck, and tests on every PR.

## Layout

| Module           | Owns                                                                    |
| ---------------- | ----------------------------------------------------------------------- |
| `src/store.ts`   | All state; the only module touching localStorage; notifies subscribers.  |
| `src/scheduler.ts` | Finds due reminders; the 15 s tick, start, and visibilitychange checks. |
| `src/notifications.ts` | Notification permission and delivery with in-page banner fallback. |
| `src/main.ts`    | App wiring: form, list rendering, mark-done.                             |
| `src/ui.ts`      | DOM rendering and form event plumbing.                                   |
