# Architecture

One repo with parts that are built and released on their own (since 29 Dec), and vertical slices inside the web app (since 2.0.1).

## The parts

```
apps/
  web/            the web app: what you see, and what has to work offline
  server/         the server: makes programs by asking Claude (docs/cloud.md)
packages/
  core/           what both use: data types, the exercises, limits
  api/            what the server and the apps say to each other: openapi.json, and types made from it
infra/            what's in Google Cloud, as Terraform (docs/google-cloud.md)
docs/
test/             checks that the parts and slices keep to the rules below
```

Later: `apps/android` (Kotlin) and `apps/ios` (Swift).

1. **The app and the server know nothing about each other.** Both may use `@trana/core/<file>`, and core uses neither, nor any package. The app also uses `@trana/api`, which is made from the server's schemas (`apps/server/src/api/`) by `bun run api`; never edit it by hand.
2. **Each part has its own `package.json`,** and only sees the packages listed there. If the app tries to use the server's Firestore package, it isn't found.
3. **Logic lives on the server, presentation in the apps,** as far as possible. Kotlin and Swift can't use core, so every rule an app needs is written once per app. A rule goes in an app only if the app needs it without a connection.
4. **Core isn't a drawer for things that might be shared.** Something moves there when both the app and the server use it. What only the server uses belongs in the server.

**On its way:** the web app still has most of the logic, since it's older than the server. It moves one area at a time (`docs/logic-on-the-server.md`); History and the graph have moved.

Commands run from the top folder: `bun run test`, `bun run check` and so on go through all the parts. Inside a part, `bun test` runs only its own. (`bun test` at the top doesn't work: the web app's tests need its setup.)

# The web app: vertical slices

Paths below are inside `apps/web/`.

## Idea

Code is grouped by **feature**, not by layer. Each feature is a slice that owns its screen, its rules, its styles and its tests, in one folder. A change to one feature (say, a Finish button on Train) should touch one folder.

What several slices need lives in a small **shared** layer. Shared code never depends on a slice.

## Layout

```
index.html                <head> and an empty #root; public/ (manifest, icons)
src/
  main.tsx                the page's entry point: startApp(), and following other tabs
  start.tsx               startApp(): the data store, ctx, the screens, the router and App
  routes.tsx              which screen each URL shows (docs/routing.md); pathFor()
  App.tsx                 the root: header, tab links, the routed screen, toast, timer bar
  styles/
    base.css              tokens (colours, type, spacing, radii), reset, page layout
    fonts/                the app's own copy of Familjen Grotesk, with its licence
    components.css        shared building blocks: buttons, inputs, cards, panels, chips, segmented control, toast
  shared/
    context.ts            the contract between the shell and the slices
    store.ts              saving on the device
    app-data.ts           the data as one Solid store: read reactively, write with update()
    dom.ts                $(), app version
    duration.ts           how long a workout took
    Fold.tsx              a line that opens, in a list
    toast.tsx             the notice at the top of the screen (text or JSX, with a close button)
  features/
    train/                Solid. The workout: one exercise open, set by set, and a bar with the rest and what comes next
      index.ts            public API
      Train.tsx           screen: state, saving, opening what the URL asks for
      ProgramTiles.tsx  EntryCard.tsx  Stepper.tsx  WorkoutBar.tsx  FinishedPanel.tsx   components; display only, changes go out as callbacks
      ask.ts              asking the server for the workouts, also when Train isn't on screen
      session.ts          rules: a workout from what the server prepared, up next after one done here, new day
      finish.ts           rules: the summary in words
      form.ts             rules: the session as edited on screen (text fields), add/remove set
      sets.ts             rules: set by set: what a set starts from, plus and minus, what comes next
      train.css
    history/              Solid. Past sessions, from the server; filter, open, delete
      index.ts  History.tsx  history.css
      list.ts             rules: the words on a line, and the months
    latest/               Solid. The latest from the server, and what was seen last time until it comes
      index.ts            (docs/logic-on-the-server.md)
      latest.ts           asking and keeping answers; no screens, no browser
      use-latest.ts       `useLatest`, for a component
      Connection.tsx  latest.css   the sign in the header, and what it means
    programs/             Solid. Program editor: one exercise open, a draft until Save. The programs are on the server
      index.ts  Programs.tsx  SlotEditor.tsx  programs.css
      ProgramBar.tsx      at the bottom: its muscles and how long it takes, from the server; follows the draft
      muscles.ts          rules: which muscles to show there
      editor.ts           rules: the draft (sets as text), catching up with changes made elsewhere, slots, going back
    exercises/            Solid. Exercise bank editor (a draft until Save); alternatives
      index.ts  Exercises.tsx  ExerciseForm.tsx  exercises.css
      ExerciseFinder.tsx  the searchable list, also used by Programs to pick an exercise
      find.ts             rules: search, movement and equipment filters
      bank.ts             rules: the draft, new exercises and their ids, muscles, in use, alternatives shown
    saving/               Solid. Saves the log with the account (docs/account.md), shown on the App page
      index.ts  AccountPanel.tsx  saving.css
      Welcome.tsx         the login screen, in place of the others when there's no account here
      saving.ts           sending and fetching, the first time, logging out; no screens, no browser
      records.ts          rules: the data as records and back, and what's waiting
      text.ts             rules: the words for what's saved and waiting
      mount.ts            when to save, and the browser's part
    account/              Solid. Logging in with Google (docs/google-cloud.md)
      index.ts  PrivacyNotice.tsx  account.css
      account.ts          who's logged in, and proof of it for the server
      google.ts  firebase.ts   rules: Google's page and its answer; Firebase's two requests
      config.ts           which app we are; public
    backup/               Solid. App page: export, import, version line
      index.ts  Backup.tsx  backup.css
      backup-file.ts      rules: the file format, reading and merging an import
      summary.ts          rules: the device line and the import summary
    updates/              new-version notices (no screen: speaks through the toast)
      index.ts  Updates.tsx
      version.ts          rules: when to say "Updated to version x"
    limits/               Solid. Limits and the exercises marked as hurting or working
      index.ts  Limits.tsx  limits.css
    progress/             Solid. An exercise over time, shown by Train's cards and the exercise form
      index.ts  ExerciseProgress.tsx  ProgressChart.tsx  progress.css
      progress.ts         rules: the words, the axis, where points go. The points come from the server
    suggest/              Solid. Asking for programs, or for a change to one
      index.ts            two screens that share parts.tsx: who's logged in, what's being asked
      Suggest.tsx  FormView.tsx  SuggestionView.tsx     new programs
      Change.tsx          a change to one program
      Consent.tsx  Waiting.tsx  suggest.css
      form.ts             rules: the form, and the request it becomes
      asking.ts           rules: asking the server until there's an answer, also after a restart
      use.ts              rules: from an answer to programs of your own, or a changed one
    muscles/              Solid. The muscle map, shown by Programs and Train's finish summary
      index.ts  MuscleMap.tsx  muscles.css
      body.ts             the drawing: one shape per muscle, front and back
    timer/                Solid. Rest timer bar; start(seconds) is its public API
      index.ts  Timer.tsx  timer.css
      countdown.ts        rules: seconds left, +30 s
  service-worker/sw.js    template; scripts/build-sw.ts fills in the version and offline list
scripts/build-sw.ts       runs after the build
test/
  solid-setup.ts          test preload: a DOM (happy-dom) and Solid's compiler for .tsx
  left-behind.ts          test preload: fails a test that leaves something on the page or in the browser
                          (the clock, timers and so on: packages/core/src/testing/left-behind.ts)
  app.test.tsx            the whole app with its routes: tabs, URLs, back, drafts kept
  fake-context.ts         a slice context for component tests (real store, fake save)
  screen.tsx              shows a slice's View in tests the way the router does
```

Core, in `packages/core/src/`, imported as `@trana/core/<file>`:

```
types.ts                data types
data.ts                 schema, ids, constants (muscles, patterns, measures), lists, sessions newest first
format.ts               numbers, dates, units, summaries, rest seconds
catalogue.ts            the exercises that come with the app, starting data (no programs), and bringing older data up to date
catalogue.json          one exercise per line (scored by docs/exercise-scoring.md)
limits.ts               what to be careful with or avoid: verdict() (docs/limits.md)
muscle-load.ts          an exercise's main muscles
alternatives.ts         what an exercise can be swapped to: similarity, softer or harder
programs/               asking for programs and changes: what's sent and answered, and showing and saving the answer
testing/                made-up data for the tests in all parts
```

Tests aren't listed: each folder has its own `tests/` with them (`src/features/train/tests/form.test.ts` tests `src/features/train/form.ts`). `apps/web/test/` holds the whole-app tests and what the app's tests share.

## Rules

1. **A slice's public API is its `index.ts`.** Other slices import a slice only as `@features/<slice>`, never its other files; the app's shared code as `@shared/<file>`, and core as `@trana/core/<file>`. Inside a slice, imports are relative. Example: Programs imports `ExerciseFinder` from `@features/exercises`.
2. **Slices never import another slice's screen.** Public APIs export rules and data functions, plus the slice's own `create`. Only the shell (`start.tsx`) calls `create`, and only the shell uses the router: slices move between screens with `ctx.navigate`.
3. **Shared code never imports from `features/`.** `src/shared/` is for the app only: the store, `ctx`, the toast.
4. **Rules are pure and tested.** Screen files (`Train.tsx` etc.) hold DOM code only; anything worth testing goes in a rules file next to it, with a test in the slice's `tests/` folder. Solid screens also get component tests (`<Slice>.test.tsx`) for behaviour: typing, saving, buttons.
5. **Styles: slices use the shared layer first.** A slice's CSS only covers what's specific to it, and uses the tokens from `base.css` (colours, sizes, radii) rather than its own values. A new building block that a second slice needs moves to `components.css`.
6. **Every file the app loads is in the service worker's offline list.** Since the TypeScript move the build generates that list, so this is no longer checked by hand.

Rules 1, 2 (the router part), 3 and 6 are checked by `test/architecture.test.ts` in the top folder, which reads the import lines, and so are the rules for the parts. Rule 5's "tokens only" is checked roughly: slice CSS may not contain colour values.

## How a slice plugs in

Each screen slice's `index.ts` exports `create(ctx)`, which runs once when the app starts, holds the slice's state, and returns `{ View, leave(), reset() }`. The types are in `src/shared/context.ts`; how URLs map to screens is in `docs/routing.md`.

```ts
// ctx, provided by start.tsx
{
  data(),                          // the current data: a read-only Solid store
  update(d => { … }),              // change the data and save it; returns false if it couldn't be saved
  replaceData(newData),            // after an import, or when another tab saved
  navigate(view, params, { replace }), // e.g. navigate('train', { program, date }); the shell turns it into a URL
  toast(message, ms),              // shared notice: text or JSX
  flush(),                         // save what the screens are holding (before a reload or an export)
}
```

- `View` is the screen. The router renders it for its URL and removes it when you leave, so state lives in `create`, not in the component: a Programs draft survives a trip to Train. Route params arrive as props (Train's `params.program` and `params.date`).
- `leave()` saves anything pending. The route calls it when its screen is removed, and `ctx.flush()` calls every slice's.
- `reset()` runs when the data is replaced (an import, or another tab saving): slices drop their drafts, or keep what's being typed when another tab saved.
- Programs and Exercises are two screens under the Program tab, each with its own draft and Save, switched by a toggle. A new exercise is saved before it can be picked in a program.
- Slices without a screen expose what others need: `timer.start(seconds)` and the `TimerBar` the App root shows; `updates.mount(ctx)` for the new-version notices.

### Solid slices

Every slice is Solid, and so is the shell: `App.tsx` is the root component, and the router decides which screen sits in it.

- Screens read `ctx.data()` directly in JSX and memos, and update when the parts they read change (see "The data store" below).
- The screen file owns the state; smaller components (`EntryCard.tsx`, `Stepper.tsx`) only display props and report changes through callbacks, so all writes happen in one place.
- What's being typed lives in the store as text (`form.ts`), and numbers are parsed only when saving, so a field never changes under your fingers (`17,` stays `17,` while you type `17,5`).
- Train opens what the URL asks for when its params change. The effect only notices the change; the opening itself (save what's pending, read the data, fill the draft) runs as its own task right after, like a tap would. Opening reads a plain `snapshot` of the data, because the draft is a copy that must not follow the store while you type.

### The data store

All data is one Solid store, made in `src/shared/app-data.ts` and handed out through `ctx`.

- **Reading:** `ctx.data()` returns the store. Reading it in a component or memo tracks exactly the parts read, so a screen updates when they change: Train's tiles after a save, History after another tab saves, Programs' exercise lists after a new exercise. No `show()` redraws.
- **Writing:** only through `ctx.update(d => { … })`, which applies the change and saves the data in one step. Writing to `ctx.data()` directly doesn't work (store proxies are read-only).
- **Replacing:** `ctx.replaceData(next)` after an import, or with `{ external: true }` when another tab saved (not saved again here). Slices then get `reset()`.
- **Drafts stay drafts:** Train's session and the Programs and Exercises editors keep their own stores while you edit, and write to the data on save. The data changing underneath doesn't overwrite what's being typed.
- **Tests:** `test/fake-context.ts` gives component tests a context with the real store and a counting fake save.

## How we got here

The rest of this file is the original plan for moving from one `app.js` to slices (version 2.0.1), kept for the record. Since then: TypeScript, Bun and Vite (`docs/stack.md`), Solid for every screen, one data store, and the router (`docs/routing.md`).

### Where the code went

| Today | Moves to |
| --- | --- |
| `model.js`: schema, constants, ids, `programList`, `exerciseList`, `sessionsNewestFirst`, `entryHasData`, `sessionHasData`, `orderedEntries` | `shared/data.js` |
| `model.js`: `fmtNum`, `parseNum`, `unitLabel`, `weightLabel`, `summarize`, `restSeconds` | `shared/format.js` |
| `model.js`: `upgradeV1`; `seed.js` | `shared/upgrade.js`, `shared/seed.js` |
| `model.js`: `upNext`, `lastFor`, `defaultPick`, `newSession`, `openSession`, `pickExercise` | `features/train/session.js` |
| `model.js`: `similarity`, `mainMuscles`, `alternatives` | `features/exercises/alternatives.js` |
| `model.js`: `backupOf`, `readBackup`, `mergeData` | `features/backup/backup-file.js` |
| `store.js` | `shared/store.js` |
| `app.js` sections | the matching slice's screen file; navigation stays in `app.js` |
| `styles.css` | `base.css`, `components.css` and one file per slice |
| `test/model.test.js` | split to sit next to each rules file |

`upgradeV1` uses the seed bank but not the session rules, so `shared/` stays free of slice imports.

### Steps

Each step keeps all tests passing and the app working, and is its own commit:

1. Create `shared/` and move the shared rules and their tests.
2. Move the rules into the slices (`session.js`, `alternatives.js`, `backup-file.js`) with their tests.
3. Split `app.js` into the slice screens and a thin shell.
4. Split the CSS into `base.css`, `components.css` and slice files.
5. Add `test/architecture.test.js` (it can only pass once the move is done), and update the service worker list, `CLAUDE.md` and the README.

Then a full run in a phone-sized browser, the same as for 2.0: upgrade, logging, switching exercise, skipping, history, editing, export, import, offline.

**Release:** no behaviour changes, so a patch release (**v2.0.1**). The notes from the gym (save toast, weight fill, Finish) follow as changes inside `features/train/`.

### Not doing (then)

- No framework and no build step. Plain modules and `<link>` tags still cover this.
- Modules don't touch the page when imported, so tests can import any slice's rules and Node never needs a browser.
- No event bus between slices. Navigation and `show()` re-rendering from the current data are enough for now.
