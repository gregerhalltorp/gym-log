# Gym log

A workout log for a three-day full-body strength program. Pick the day, see each exercise's target and what you lifted last time, and type in weights and reps set by set. It saves as you type, works offline, and installs on your phone like an app.

Everything is plain HTML, CSS and JavaScript: no build step.

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page's markup |
| `css/base.css`, `css/components.css` | Shared styles: tokens and building blocks |
| `js/app.js` | The shell: starts the app, tabs and navigation |
| `js/shared/` | Code several features use: data, formatting, storage, upgrade |
| `js/features/<feature>/` | One folder per feature (train, history, programs, exercises, backup, updates, timer) with its screen, rules, tests and styles |
| `sw.js` | Service worker that makes it work offline |
| `manifest.webmanifest` | App name, colours and icons for installing |
| `icons/` | App icons |
| `test/` | Architecture checks and test fixtures; run all tests with `node --test` |
| `docs/` | Design notes and plan |

## Put it online with GitHub Pages

1. Push these files to the root of a GitHub repo, on the `main` branch.
2. In the repo, open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to *Deploy from a branch*, then pick `main` and `/ (root)`. Save.
4. After a minute or two the page shows the address, like `https://<your-username>.github.io/gym-log/`.

GitHub Pages on a private repo needs a paid GitHub plan. On the free plan, make the repo public. The repo holds no workout data: that stays on your phone.

## Install it on your phone

- **iPhone (Safari):** open the address, tap **Share**, then **Add to Home Screen**.
- **Android (Chrome):** open the address, tap the **⋮** menu, then **Install app** or **Add to Home screen**.

Open it once with a connection so it can save itself for offline use.

## Bring in your history

Your log is stored on the device, so a new install starts empty. To bring in a backup:

1. Save the backup file (`gym-log-backup-….json`) somewhere on the phone, such as Files or Downloads.
2. In the app, go to **Program → Backup → Import backup** and pick the file.
3. Check the summary and tap **Import**.

Use **Export backup** now and then. If the phone is lost or the app is deleted, the backup is the only copy.

## Updating the app

When you change any file, also change `VERSION` at the top of `sw.js` (for example `gym-log-v2`). Otherwise phones keep showing the old version. An installed app picks up a new version the next time it's opened with a connection, and shows it the launch after that.
