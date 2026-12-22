# Architecture: vertical slices

Status: **done** in version 2.0.1. Since the move to TypeScript (`docs/stack.md`), paths are `src/…` and files `.ts`; the rules are unchanged except where noted below.

## Idea

Code is grouped by **feature**, not by layer. Each feature is a slice that owns its screen, its rules, its styles and its tests, in one folder. A change to one feature (say, a Finish button on Train) should touch one folder.

What several slices need lives in a small **shared** layer. Shared code never depends on a slice.

## Layout

```
index.html  sw.js  manifest.webmanifest
css/
  base.css                tokens (colours, type, spacing, radii), reset, page layout
  components.css          shared building blocks: buttons, inputs, cards, panels, chips, segmented control, toast
js/
  app.js                  shell: starts the app, tabs, navigation, hands each slice its context
  shared/
    data.js               schema, ids, constants (muscles, patterns, measures), lists, sessions newest first
    format.js             numbers, dates, units, summaries, rest seconds
    store.js              saving on the device
    upgrade.js            version 1 → 2 upgrade
    seed.js               starting exercise bank and program
    dom.js                $(), esc(), toast()
    data.test.js  format.test.js  upgrade.test.js
  features/
    train/                program tiles, session cards, exercise picker, skip, (later: finish, save toast, weight fill)
      index.js            public API
      train.js            screen
      session.js          rules: up next, last time, default pick, new/open session, entry order
      session.test.js
      train.css
    history/              session list, edit, delete
      index.js  history.js  history.css
    programs/             program editor
      index.js  programs.js  programs.css
    exercises/            exercise bank editor; alternatives and progression
      index.js  exercises.js  alternatives.js  alternatives.test.js  exercises.css
    backup/               App page: export, import, version line
      index.js  backup.js  backup-file.js  backup-file.test.js  backup.css
    updates/              new-version notices
      index.js  updates.js
    timer/                rest timer
      index.js  timer.js  timer.css
test/
  architecture.test.js    checks the rules below
```

## Rules

1. **A slice's public API is its `index.js`.** Other slices import only from `features/<slice>/index.js`, never from its other files. Example: Train imports `alternatives` from `features/exercises/index.js`.
2. **Slices never import another slice's screen.** Public APIs export rules and data functions, plus the slice's own `mount`. Only `app.js` calls `mount`.
3. **Shared code never imports from `features/`.**
4. **Rules are pure and tested.** Screen files (`train.js` etc.) hold DOM code only; anything worth testing goes in a rules file next to it, with a `.test.js` beside it.
5. **Styles: slices use the shared layer first.** A slice's CSS only covers what's specific to it, and uses the tokens from `base.css` (colours, sizes, radii) rather than its own values. A new building block that a second slice needs moves to `components.css`.
6. **Every file the app loads is in the service worker's offline list.** Since the TypeScript move the build generates that list, so this is no longer checked by hand.

Rules 1, 3 and 6 are checked by `test/architecture.test.js`, which reads the import lines and `sw.js`. Rule 5's "tokens only" is checked roughly: slice CSS may not contain colour values.

## How a slice plugs in

Each slice's `index.js` exports `mount(ctx)`, which sets up its part of the page once and returns `{ show(params), hide() }`.

```js
// ctx, provided by app.js
{
  data(),                 // the current data
  save(),                 // write data to the device; returns false if it couldn't
  replaceData(newData),   // after an import
  navigate(view, params), // e.g. navigate('train', { program, date })
  toast(html, ms),        // shared notice
}
```

- `show(params)` runs when the tab opens (or when another slice navigates to it), and renders from `ctx.data()`.
- `hide()` runs when leaving: Train uses it to save a pending change.
- `reset()` runs when the data is replaced (an import, or another tab saving): slices drop their drafts.
- Programs and Exercises are two views under the Program tab, each with its own draft and Save. A new exercise is saved before it can be picked in a program.
- Slices that aren't tabs (updates, timer) mount without a view and expose what others need: `timer.start(seconds)`.

The markup for each view stays in `index.html` (one `<section>` per tab), so the first screen draws before any script runs.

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
