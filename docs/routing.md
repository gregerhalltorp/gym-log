# Routing: an App root with a router

> Paths here are as they were when this was written. Since 29 Dec the app is in `apps/web/`, and what it shares with the server in `packages/core/` (`docs/architecture.md`).

Status: **built** (after review: the router; the tile choice and the History filter stay out of the URL; the Programs/Exercises toggle replaces the history entry).

Differences from the proposal, found while building:

- **`pathFor(view, params)` instead of the typed `paths`.** Slices navigate by view name through `ctx.navigate`, so one small function in `routes.tsx` turns a view into a URL for both `ctx.navigate` and the tab links. The typed `paths` would only have been used in that one place.
- **Train's tab is `#/train`, and `#/` goes there.** The router marks a link "active" for its URL or one below it, except the root, which only matches exactly. With Train at `#/train`, its tab stays lit on `#/train/:program/:date` too.
- **The Program tab links to `#/program`,** which goes on to the half used last. That keeps the tab lit on both halves.
- **`src/start.tsx`** holds what the plan put in `main.tsx` (`startApp()`), so `test/app.test.tsx` can start the real app with a memory history and made-up data. `main.tsx` only calls it and follows other tabs.
- **Train opens a URL's session as its own task.** An effect notices the URL change; the opening runs right after, like a tap. Doing it inside the effect made Solid warn about reads that don't track, and the warnings were right that nothing there should track.
- **Picking another program or date on a session URL** replaces the URL with `#/train`, so the URL never names a session that isn't on screen.

## Why

Today `src/app.ts` is a plain-TypeScript shell. It shows and hides one `<section>` per tab, calls each slice's `show`/`hide`, and keeps track of which Program sub-tab was used last. It works, but:

- **No URLs.** The app is always at `…/gym-log/`, so Android's back gesture leaves the app instead of going back a tab (a backlog item).
- **Navigation is hand-written.** `navigate()`, the tab bar's `aria-current`, the Program sub-tabs and "open this session from History" are all wired by hand.
- **The shell is the last part of the app that isn't Solid.**

A router gives each screen a URL, makes back and forward work, and replaces the hand-written navigation with routes and plain links.

## What we use

- **`@solidjs/router` 2.0.1**, the Solid 2 version. Its API differs from most examples online, which are for Solid 1:
  - Routes are a config list passed to `createRouter`. There are no `<Route>` components.
  - Links are plain `<a href>`. The router intercepts clicks and sets `aria-current` and `data-active` on its own.
  - `paths` is a typed URL builder made from the routes, so `paths.train.session('hinge-focus', '2026-12-17')` is checked when type checking.
- **Hash history** (`hashHistory()`): URLs look like `…/gym-log/#/history`.
  - GitHub Pages and the service worker only ever see `index.html`, so reloading any screen works, online or offline.
  - No `base` setting is needed, since the path lives after the `#`.
- **Not used:** `Document.tsx`, server rendering (never needed here), file-system routes, or lazy-loaded routes. The whole app is cached for offline use anyway, so splitting it buys nothing.

## Routes

| URL | Screen | Notes |
|---|---|---|
| `#/` | Train | The workout in progress or the program up next; after that, the one picked last |
| `#/train/:program/:date` | Train, one session | Where History's Edit goes |
| `#/train/:program/:date/2` | Train, the second session that day | Same numbering as the session id |
| `#/history` | History | |
| `#/program/programs` | Programs | |
| `#/program/exercises` | Exercises | |
| `#/program/limits` | Limits | |
| `#/program/suggest` | Asking for programs, and the suggestion | |
| `#/program/change/:program` | Asking for a change to a program | |
| `#/program` | goes to whichever of the two was used last | Same as today's Program tab |
| `#/app` | App page (backup, version) | |
| anything else | goes to `#/` | |

**Back gesture:**
- Switching tabs adds a history entry, so back returns to the previous tab.
- Back from the first screen leaves the app, as now.
- History → Edit → back returns to History.
- Switching between Programs and Exercises replaces the entry instead of adding one, so back leaves the Program tab rather than flipping between its two halves.

## The shell

| File | Role |
|---|---|
| `index.html` | Only `<head>` and `<div id="root">`. The header, tab bar and sections move into JSX. |
| `src/main.tsx` (replaces `app.ts`) | Starts the app: creates the data store and the slices, then renders `<App>`. Listens for other tabs saving. |
| `src/App.tsx` | The root: header, tab bar (`<a>` links), the routed screen, the toast and the timer bar. |
| `src/routes.ts` | The route list and `createRouter`, with `paths` exported for the shell. |

The tab bar's styles move from `button` to `a` selectors. The router sets `aria-current` for exact matches, which we already style, and `data-active` for "this tab or below it". The Program tab uses `data-active`, so it stays lit on both `/program/programs` and `/program/exercises`.

**First paint:** today the header is in `index.html`, so it shows before any script runs. Afterwards the header waits for the script. The script is cached on the phone, so this should be unnoticeable; I'll compare in the phone-sized check.

## The slice contract

A routed screen is removed from the page when you leave it. Today's screens stay mounted and hidden, which is why a Programs draft survives a trip to Train. To keep that, **each slice's state lives outside its component**, created once when the app starts. The component only draws it. Most slices already work this way: their state is made in `mount(ctx)`, not inside the component.

```ts
// Before: mount(ctx) renders into a section and returns { show, hide, reset }.
// After:
export function create(ctx: AppContext): Slice;

interface Slice<P = {}> {
  /** The screen. The route renders it; it's removed when you leave. */
  View: Component<P>;
  /** Leaving the screen, or the page closing: save what's held (Train's pending save). */
  leave?(): void;
  /** The data was replaced (import, another tab): drop or keep drafts as today. */
  reset?(opts?: { external?: boolean }): void;
}
```

- **`show(params)` goes away.** Route parameters reach the screen as props (`View` for Train takes `program` and `date`). Train opens the session when they change, from the apply step of an effect, where writes are allowed.
- **`leave()` replaces `hide()`.** The route calls it when its screen is removed. `ctx.flush()` calls it for the screen on show, as `hide()` is called today (before a restart or an export).
- **Slices don't import the router.** `ctx.navigate(view, params)` stays as the way a slice moves somewhere (History's Edit). The shell turns it into a URL with `paths`. This keeps slices testable without a router, and keeps `src/shared/` free of the route list, which imports the slices.
- **Timer and the toast** stay as they are, except that `App.tsx` renders them instead of their own mount points. Updates doesn't change.

## Tests

- **Slice component tests** render `View` directly with props, without a router. They change little: `mount(ctx)` becomes `create(ctx)` plus rendering `View`.
- **New `test/app.test.tsx`** renders the whole `App` with `memoryHistory`. It checks that:
  - each tab link shows its screen;
  - History's Edit opens that session, and back returns to History;
  - `#/program` goes to the sub-tab used last;
  - an unknown URL goes to Train;
  - a Programs draft survives going to Train and back.
- **`test/architecture.test.ts`** follows the new entry point (`main.tsx`).
- **The Playwright script** switches from `button[data-v=…]` to the tab links, and adds a check of the back button.

## Size

I measured it: a minimal hash router added to the current build takes the script from **38 to 49 kB gzipped** (+10 kB). Some of that comes back from deleting `app.ts`'s navigation code, but not much.

The alternative is about 40 lines of our own: hash URLs, a `hashchange` listener and a signal for the current route. It would add under 1 kB and give the same URLs and back gesture. We'd lose typed `paths`, automatic `aria-current`/`data-active`, and experience with the real router.

My suggestion: **the router.** Learning the tools is one of the project's aims, and 10 kB that's downloaded once and kept offline is a fair price.

## Steps

1. Add `@solidjs/router`. Write `routes.ts`, `App.tsx` and `main.tsx`, and move the header and tab bar into JSX.
2. Change the slices to `create(ctx)` → `{ View, leave, reset }`, one at a time, each with its tests.
3. Add `test/app.test.tsx`, and update the architecture test and the Playwright script.
4. Delete `app.ts`'s navigation, and update `docs/architecture.md`, `CLAUDE.md` and the backlog (the back gesture item is done).
5. Check in a phone-sized browser: back gesture, reload on every screen, offline, an update from the current release.

Release: a minor version (`#minor`), since the back gesture and URLs are new behaviour.

## Questions for you

1. **Router or our own 40 lines?** (Suggestion above: the router.)
2. **Should picking a program tile on Train change the URL** (`#/train/hinge-focus`)? Then back would step through programs you tapped. Suggestion: no. The tile choice stays as screen state, and only History's Edit puts a session in the URL.
3. **Should History's program filter be in the URL** (`#/history?program=squat-focus`)? Suggestion: no, for the same reason.
4. **Programs ↔ Exercises replacing the history entry** rather than adding one: does that match how you'd expect back to behave?
