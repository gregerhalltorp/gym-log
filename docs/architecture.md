# Architecture: vertical slices

Status: **done** in version 2.0.1. Since the move to TypeScript (`docs/stack.md`), paths are `src/…` and files `.ts`; the rules are unchanged except where noted below.

## Idea

Code is grouped by **feature**, not by layer. Each feature is a slice that owns its screen, its rules, its styles and its tests, in one folder. A change to one feature (say, a Finish button on Train) should touch one folder.

What several slices need lives in a small **shared** layer. Shared code never depends on a slice.

## Layout

```
index.html                public/ (manifest, icons)
src/
  app.ts                  shell: starts the app, tabs, navigation, hands each slice its context
  styles/
    base.css              tokens (colours, type, spacing, radii), reset, page layout
    components.css        shared building blocks: buttons, inputs, cards, panels, chips, segmented control, toast
  shared/
    types.ts              data types
    context.ts            the contract between the shell and the slices
    data.ts               schema, ids, constants (muscles, patterns, measures), lists, sessions newest first
    format.ts             numbers, dates, units, summaries, rest seconds
    store.ts              saving on the device
    app-data.ts           the data as one Solid store: read reactively, write with update()
    upgrade.ts  seed.ts   version 1 → 2 upgrade; starting exercise bank and program
    dom.ts                $(), app version
    toast.tsx             the notice at the top of the screen (text or JSX, with a close button)
    data.test.ts  format.test.ts  upgrade.test.ts  app-data.test.ts  toast.test.tsx
  features/
    train/                Solid. Program tiles, session cards, exercise picker, skip
      index.ts            public API
      Train.tsx           screen: state, saving, and mount()
      ProgramTiles.tsx  EntryCard.tsx  SetRow.tsx   components; display only, changes go out as callbacks
      session.ts          rules: up next, last time, default pick, new/open session
      form.ts             rules: the session as edited on screen (text fields), add/remove set, last weights
      session.test.ts  form.test.ts  Train.test.tsx
      train.css
    history/              Solid. Session list, filter, edit, delete
      index.ts  History.tsx  history.css
      list.ts             rules: the filter options and what each session card shows
      list.test.ts  History.test.tsx
    programs/             Solid. Program editor (a draft until Save)
      index.ts  Programs.tsx  SlotEditor.tsx  programs.css
      editor.ts           rules: the draft (sets as text), add/move/remove slots, archive or delete, exercise choices
      editor.test.ts  Programs.test.tsx
    exercises/            Solid. Exercise bank editor (a draft until Save); alternatives
      index.ts  Exercises.tsx  ExerciseForm.tsx  exercises.css
      bank.ts             rules: the draft, new exercises and their ids, muscles, in use, alternatives shown
      alternatives.ts     rules: similarity and alternatives (also used by Train)
      bank.test.ts  alternatives.test.ts  Exercises.test.tsx
    backup/               Solid. App page: export, import, version line
      index.ts  Backup.tsx  backup.css
      backup-file.ts      rules: the file format, reading and merging an import
      summary.ts          rules: the device line and the import summary
      backup-file.test.ts  summary.test.ts  Backup.test.tsx
    updates/              new-version notices (no screen: speaks through the toast)
      index.ts  Updates.tsx
      version.ts          rules: when to say "Updated to version x"
      version.test.ts
    timer/                Solid. Rest timer bar; start(seconds) is its public API
      index.ts  Timer.tsx  timer.css
      countdown.ts        rules: seconds left, +30 s
      countdown.test.ts  Timer.test.tsx
  service-worker/sw.js    template; scripts/build-sw.ts fills in the version and offline list
test/
  architecture.test.ts    checks the rules below
  solid-setup.ts          test preload: a DOM (happy-dom) and Solid's compiler for .tsx
  fake-context.ts         a slice context for component tests (real store, fake save)
  fixtures/               made-up data
```

## Rules

1. **A slice's public API is its `index.ts`.** Other slices import a slice only as `@features/<slice>`, never its other files; shared code as `@shared/<file>`. Inside a slice, imports are relative. Example: Train imports `alternatives` from `@features/exercises`.
2. **Slices never import another slice's screen.** Public APIs export rules and data functions, plus the slice's own `mount`. Only `app.ts` calls `mount`.
3. **Shared code never imports from `features/`.**
4. **Rules are pure and tested.** Screen files (`Train.tsx` etc.) hold DOM code only; anything worth testing goes in a rules file next to it, with a `.test.ts` beside it. Solid screens also get component tests (`<Slice>.test.tsx`) for behaviour: typing, saving, buttons.
5. **Styles: slices use the shared layer first.** A slice's CSS only covers what's specific to it, and uses the tokens from `base.css` (colours, sizes, radii) rather than its own values. A new building block that a second slice needs moves to `components.css`.
6. **Every file the app loads is in the service worker's offline list.** Since the TypeScript move the build generates that list, so this is no longer checked by hand.

Rules 1, 3 and 6 are checked by `test/architecture.test.ts`, which reads the import lines and `sw.js`. Rule 5's "tokens only" is checked roughly: slice CSS may not contain colour values.

## How a slice plugs in

Each slice's `index.ts` exports `mount(ctx)`, which sets up its part of the page once and returns `{ show(params), hide(), reset() }`. The types are in `src/shared/context.ts`.

```ts
// ctx, provided by app.ts
{
  data(),                 // the current data: a read-only Solid store
  update(d => { … }),     // change the data and save it; returns false if it couldn't be saved
  replaceData(newData),   // after an import, or when another tab saved
  navigate(view, params), // e.g. navigate('train', { program, date })
  toast(message, ms),     // shared notice: text or JSX
  flush(),                // save what the current view is holding (before a reload or an export)
}
```

- `show(params)` runs when the tab opens (or when another slice navigates to it). Solid screens follow the data by themselves; `show` only opens what was asked for (Train) or starts a fresh draft (Programs, Exercises).
- `hide()` runs when leaving: Train uses it to save a pending change.
- `reset()` runs when the data is replaced (an import, or another tab saving): slices drop their drafts.
- Programs and Exercises are two views under the Program tab, each with its own draft and Save. A new exercise is saved before it can be picked in a program.
- Slices that aren't tabs (updates, timer) mount without a view and expose what others need: `timer.start(seconds)`.

`index.html` has the header, the tab bar and one empty `<section>` per tab (plus mount points for the toast and the timer); each slice's `mount` renders its component into its own.

### Solid slices

Every slice is Solid. The shell (`app.ts`) stays plain TypeScript: it makes the data store, mounts the slices and switches tabs.

- `mount(ctx)` creates the slice's state (signals and a store), renders the screen component into its section, and returns `show`, `hide` and `reset` as before. Those three only change state; Solid updates the page.
- Screens read `ctx.data()` directly in JSX and memos, and update when the parts they read change (see "The data store" below).
- The screen file owns the state; smaller components (`EntryCard.tsx`, `SetRow.tsx`) only display props and report changes through callbacks, so all writes happen in one place.
- What's being typed lives in the store as text (`form.ts`), and numbers are parsed only when saving, so a field never changes under your fingers (`17,` stays `17,` while you type `17,5`).

### The data store

All data is one Solid store, made in `src/shared/app-data.ts` and handed out through `ctx`.

- **Reading:** `ctx.data()` returns the store. Reading it in a component or memo tracks exactly the parts read, so a screen updates when they change: Train's tiles after a save, History after another tab saves, Programs' exercise lists after a new exercise. No `show()` redraws.
- **Writing:** only through `ctx.update(d => { … })`, which applies the change and saves the data in one step. Writing to `ctx.data()` directly doesn't work (store proxies are read-only).
- **Replacing:** `ctx.replaceData(next)` after an import, or with `{ external: true }` when another tab saved (not saved again here). Slices then get `reset()`.
- **Drafts stay drafts:** Train's session and the Programs and Exercises editors keep their own stores while you edit, and write to the data on save. The data changing underneath doesn't overwrite what's being typed.
- **Tests:** `test/fake-context.ts` gives component tests a context with the real store and a counting fake save.

## Where today's code goes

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

## Steps

Each step keeps all tests passing and the app working, and is its own commit:

1. Create `shared/` and move the shared rules and their tests.
2. Move the rules into the slices (`session.js`, `alternatives.js`, `backup-file.js`) with their tests.
3. Split `app.js` into the slice screens and a thin shell.
4. Split the CSS into `base.css`, `components.css` and slice files.
5. Add `test/architecture.test.js` (it can only pass once the move is done), and update the service worker list, `CLAUDE.md` and the README.

Then a full run in a phone-sized browser, the same as for 2.0: upgrade, logging, switching exercise, skipping, history, editing, export, import, offline.

**Release:** no behaviour changes, so a patch release (**v2.0.1**). The notes from the gym (save toast, weight fill, Finish) follow as changes inside `features/train/`.

## Not doing

- No framework and no build step. Plain modules and `<link>` tags still cover this.
- Modules don't touch the page when imported, so tests can import any slice's rules and Node never needs a browser.
- No event bus between slices. Navigation and `show()` re-rendering from the current data are enough for now.
