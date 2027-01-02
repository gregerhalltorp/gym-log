# Stack: TypeScript, Bun and Solid

> Paths here are as they were when this was written. Since 29 Dec the app is in `apps/web/`, and what it shares with the server in `packages/core/` (`docs/architecture.md`).

Status: **phases 1 and 2 done**: every screen is Solid, and the data is one Solid store. Decisions: Solid 2.0, `bun:test`, Vite.

## Goals

1. **A good app**: types catch data mistakes before they reach a phone; screens update only what changed.
2. **Experience with the tools**: TypeScript, Bun and Solid, used the way they're meant to be used.
3. **Easy to find your way around as it grows**, for Greger and for Claude: the same shape in every slice, types that document the data, short imports, and checks that keep it that way.

The vertical slices stay exactly as in `docs/architecture.md`. What changes is the language, the tooling and, later, how screens are written.

## Phase 1: TypeScript and Bun (one release)

No visible changes. The app is still plain DOM code, now in TypeScript and built by Vite.

### Tools

| Tool | Used for |
| --- | --- |
| **Bun** | Installing packages (`bun.lock` committed), running scripts, running tests (`bun test`) |
| **TypeScript** (strict) | Type checking with `tsc --noEmit` (TypeScript 7). The app is checked with `noUncheckedIndexedAccess`; tests use a slightly looser config (`tsconfig.test.json`). |
| **Vite** | Dev server with reload, and the production build into `dist/` |

Dependencies are only dev tools in phase 1, with exact versions pinned. The app itself still ships no third-party code.

### Types

`src/shared/types.ts` describes the data once: `Data`, `Exercise`, `Program`, `Slot`, `Session`, `Entry`, `Set`, `Settings`, and the union types for patterns, muscles and measures. Everything else imports from there, so hovering over a variable in the editor shows what it is.

The version 1 shape gets its own `V1Data` type, used only by the upgrade.

### Layout

The slice folders stay as they are; files become `.ts`, and `js/` becomes `src/`, where TypeScript projects usually keep their code. Two small additions for finding your way around:

- **Short imports:** `@shared/data` and `@features/train` instead of `../../shared/data.js`.
- **The same file roles in every slice:**

  | File | Role |
  | --- | --- |
  | `index.ts` | Public API: the only file other slices import |
  | `<Slice>.ts` (later `.tsx`) | The screen |
  | `<rules>.ts` | Pure rules, e.g. `session.ts`, `alternatives.ts` |
  | `<rules>.test.ts` | Tests for those rules, beside them |
  | `<slice>.css` | The slice's styles, imported by its screen |

### Build and offline

- Vite bundles the app into a few files with content hashes in their names.
- After the build, a small script writes the list of built files into the service worker. That replaces the hand-kept `SHELL` list and its architecture check.
- The version comes from the release workflow as a build setting (`APP_VERSION`) instead of the `sed` placeholders. Local builds show `dev`.

### Tests and checks

- Tests move from `node:test` to `bun:test`. It's a mechanical change, and they run faster.
- `test/architecture.test.ts` keeps the slice rules: imports only through `index.ts`, `shared` never importing a slice, slice CSS using only tokens. With CSS imported by each screen, the "linked from index.html" check goes away.
- CI runs `bun install --frozen-lockfile`, `bun run typecheck`, `bun test` and `bun run build` on every push to `dev`. A release does the same before deploying `dist/`.

### Steps

1. Add `package.json` scripts, Vite and TypeScript config, path aliases. Move tests to `bun:test`. (The aliases `@shared/…` and `@features/…` are defined once, under `paths` in `tsconfig.json`; Vite reads them with `resolve.tsconfigPaths` and Bun reads them by itself.)
2. Add `types.ts` and convert `shared/` to TypeScript.
3. Convert the slices' rules, then their screens.
4. Switch the build, the offline list and the version to the new setup; update the workflows.
5. Full check in a phone-sized browser, plus a simulated update from the current release.

## Phase 2: Solid (one release per slice)

Screens become Solid components, one slice at a time, starting with Train, which gains the most. Today Train redraws a whole card and restores focus whenever something changes; with Solid only the changed value updates.

- **Contract (during the move):** each slice kept `mount(ctx)` with `show`, `hide` and `reset`, so Solid and not-yet-converted slices could live side by side. With the router it became `create(ctx)` → `{ View, leave, reset }` (`docs/routing.md`).
- **Shared data:** the data is one Solid store passed through `ctx` (`src/shared/app-data.ts`); all writes go through `ctx.update`. See `docs/architecture.md`, "The data store".
- **Component files:** `<Slice>.tsx` for the screen, smaller components beside it when it grows (`Stepper.tsx`, `ExercisePicker.tsx`). Rules stay in plain `.ts` files with their tests.
- **Component tests:** `bun test` with happy-dom as the DOM, for the parts with behaviour (typing, saving, skip, set filling). See below.

### Progress

| Slice | Solid |
|---|---|
| Train | yes (2.1.0) |
| History | yes |
| Programs | yes |
| Exercises | yes |
| The data store | yes |
| Backup, Updates (and the toast), Timer | yes |
| The shell: App root and router | yes (`docs/routing.md`) |

### How Solid is set up

- **Packages:** `solid-js`, `@solidjs/web` and `@solidjs/router` (the app's only runtime dependencies then; `openapi-fetch` came on 29 Dec), `@solidjs/vite-plugin` for Vite, `@happy-dom/global-registrator` for tests.
- **TypeScript:** `"jsx": "preserve"` and `"jsxImportSource": "@solidjs/web"`; Vite's plugin compiles the JSX.
- **Tests:** `test/solid-setup.ts` (preloaded by `bunfig.toml`) registers happy-dom, compiles `.tsx` with Solid's compiler, and points `solid-js` and `@solidjs/web` at their browser builds in development flavour. Without that, Bun picks Solid's server build ("Client-only API called on the server side"). It also defines `__APP_VERSION__` as `'dev'`, which Vite fills in for the app, and gives happy-dom a real-looking address (`http://localhost/`) so the router can resolve links. Component tests call `flush()` from `solid-js` after an action: Solid 2 applies updates after a microtask.
- **Size:** the app's script grew from about 12 kB to 38 kB gzipped with Solid, and to 49 kB with the router. Most of that is Solid 2's runtime (which includes async and transitions we don't use yet) and the router. It's downloaded once and kept for offline use, so this is fine for now.
- **Solid 2 differs from most examples online** (which are Solid 1). The package's own `node_modules/solid-js/CHEATSHEET.md` is the reference: setters apply after a microtask, store setters take a draft function, no writes inside component bodies or memos, `<For>` passes the item as a value and the index as an accessor, `onMount` is now `onSettled`. For a `<select>`, set `value` on the select as well as `selected` on its options: happy-dom (the test DOM) ignores `selected` on options added after the select was created.

### Stage 3, maybe: TSRX

`@solidjs/vite-plugin` 3.0 (stable, not a pre-release as first thought) has experimental support for `.tsrx` files, and Solid's compiler can read them. Worth a try on one component, now that the slices are converted.

## Decisions

1. **Solid 2.0**, not 1.9. (The build plugin turned out to be stable already: `@solidjs/vite-plugin` 3.0.1.)
2. **Tests on `bun:test`**, not `node:test`.
3. **Vite** for dev server and build: Bun's own bundler can't compile Solid's JSX without extra plugins, while Vite is what Solid's own tooling is built around.
4. **Hono for the server** (29 Dec), not Express: it uses the same `Request` and `Response` as Bun, has its types built in and needs no other packages. Only for addresses, login and errors; our own rules don't know about it.
5. **Biome for style and linting** (29 Dec): one fast tool instead of Prettier and ESLint, with rules for Solid. Lines up to 100 characters, single quotes, two spaces, the rest is its own standard. `biome.jsonc` says why some rules are off.
6. **OpenAPI between the server and the apps** (29 Dec): described once, with Zod in the server (`@hono/zod-openapi`). The web app calls it with `openapi-fetch`, and the native apps' code will be made from the same description. Not `got`, which only runs in Node.
