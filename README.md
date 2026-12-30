# Gym log

A workout log for your own strength programs. Pick a program, see each exercise's target and what you lifted last time, and type in weights and reps set by set. It saves as you type, works offline, and installs on your phone like an app.

Written in TypeScript with [Solid](https://www.solidjs.com), built with Vite, and run and tested with [Bun](https://bun.sh).

## Working on it

```sh
bun install        # once
bun run dev        # the app, with reload
bun run server     # the server, on your computer
bun run test       # all tests
bun run typecheck  # type checking
bun run api        # after changing the server's API: writes packages/api
bun run format     # tidy up the code (Biome); bun run lint only says what's wrong
bun run build      # production build of the app, into apps/web/dist/
bun run check      # lint, types, tests and build
```

## Files

| Folder           | What it is                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------------- |
| `apps/web/`      | The app. `src/features/` has one folder per feature, with its screen, rules, tests and styles |
| `apps/server/`   | The server, which makes programs by asking Claude. `scripts/` tries the prompts out           |
| `packages/core/` | What both use: data types, the exercises, limits                                              |
| `packages/api/`  | What the server and the apps say to each other (OpenAPI), written by `bun run api`            |
| `infra/`         | What's in Google Cloud, as Terraform                                                          |
| `test/`          | Checks that the parts keep to the rules in `docs/architecture.md`                             |
| `docs/`          | Design notes and plans; start with `architecture.md`                                          |

## Releases and GitHub Pages

Work goes to `dev`; merging `dev` into `main` releases. The release workflow type checks, tests, builds with the next version number and deploys `apps/web/dist/` to GitHub Pages (Settings → Pages → Source: _GitHub Actions_). See `CLAUDE.md` for how version numbers are chosen.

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
