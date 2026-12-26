# Gym log

A workout log for your own strength programs. Pick a program, see each exercise's target and what you lifted last time, and type in weights and reps set by set. It saves as you type, works offline, and installs on your phone like an app.

Written in TypeScript with [Solid](https://www.solidjs.com), built with Vite, and run and tested with [Bun](https://bun.sh).

## Working on it

```sh
bun install        # once
bun run dev        # dev server with reload
bun test           # tests
bun run typecheck  # type checking
bun run build      # production build into dist/
```

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page's `<head>`; everything else is drawn by the app |
| `src/main.tsx`, `src/start.tsx` | Start the app: data, screens, router |
| `src/routes.tsx`, `src/App.tsx` | Which screen each URL shows; the header and tab bar around it |
| `src/shared/` | Code several features use: data types, formatting, storage, upgrade |
| `src/features/<feature>/` | One folder per feature (train, history, programs, exercises, limits, muscles, progress, backup, updates, timer) with its screen, rules, tests and styles |
| `src/styles/` | Shared styles: tokens and building blocks |
| `src/service-worker/sw.js` | Service worker template; the build fills in the files to keep offline |
| `public/` | Copied as is: app manifest and icons |
| `scripts/build-sw.ts` | Writes `dist/sw.js` after the build |
| `test/` | Architecture checks, whole-app tests, test helpers and fixtures |
| `docs/` | Design notes and plans |

## Releases and GitHub Pages

Work goes to `dev`; merging `dev` into `main` releases. The release workflow type checks, tests, builds with the next version number and deploys `dist/` to GitHub Pages (Settings → Pages → Source: *GitHub Actions*). See `CLAUDE.md` for how version numbers are chosen.

GitHub Pages on a private repo needs a paid GitHub plan. On the free plan, make the repo public. The repo holds no workout data: that stays on your phone.

## Install it on your phone

- **iPhone (Safari):** open the address, tap **Share**, then **Add to Home Screen**.
- **Android (Chrome):** open the address, tap the **⋮** menu, then **Install app** or **Add to Home screen**.

Open it once with a connection so it can save itself for offline use.

## Bring in your history

Your log is stored on the device, so a new install starts with the exercises but no programs or history. To bring in a backup:

1. Save the backup file (`gym-log-backup-….json`) somewhere on the phone, such as Files or Downloads.
2. In the app, go to **Program → Backup → Import backup** and pick the file.
3. Check the summary and tap **Import**.

Use **Export backup** now and then. If the phone is lost or the app is deleted, the backup is the only copy.

## Updating the app

Each release builds with its own version, so phones notice it by themselves: the app shows a notice while the new version downloads, and a Restart button when it's ready.
