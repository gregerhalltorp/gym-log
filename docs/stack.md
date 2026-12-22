# Stack: TypeScript, Bun and Solid

Status: **phase 1 done**. Decisions: Solid 2.0, `bun:test`, Vite. Phase 2 (Solid) is next.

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

1. Add `package.json` scripts, Vite and TypeScript config, path aliases. Move tests to `bun:test`.
2. Add `types.ts` and convert `shared/` to TypeScript.
3. Convert the slices' rules, then their screens.
4. Switch the build, the offline list and the version to the new setup; update the workflows.
5. Full check in a phone-sized browser, plus a simulated update from the current release.

## Phase 2: Solid (one release per slice)

Screens become Solid components, one slice at a time, starting with Train, which gains the most. Today Train redraws a whole card and restores focus whenever something changes; with Solid only the changed value updates.

- **Contract stays:** each slice still exports `mount(ctx)` with `show`, `hide` and `reset`. A Solid slice's `mount` renders its component into the slice's section, so Solid and not-yet-converted slices can live side by side.
- **Shared data:** once two or more slices are Solid, the data moves into a Solid store passed through `ctx`, and the `show()` redraws go away.
- **Component files:** `<Slice>.tsx` for the screen, smaller components beside it when it grows (`SetRow.tsx`, `ExercisePicker.tsx`). Rules stay in plain `.ts` files with their tests.
- **Component tests:** Solid's testing library, run by `bun test` with a DOM shim, for the parts with behaviour (picker switching, skip, set filling).

## Decisions to make

1. **Solid 1.9 or 2.0.** Solid 2.0 came out on 17 Nov 2026 (now 2.0.6), but its build plugin (`vite-plugin-solid` 3.0) is still a pre-release, and the current stable plugin supports only Solid 1.x. Options:
   - **Solid 1.9:** stable and well documented. Move to 2.0 later as its own step.
   - **Solid 2.0** with the pre-release plugin: newest, but expect rough edges and fewer answers online.

   Suggestion: **2.0**, since it's where Solid is going. Phase 2 starts with Train only, so if the pre-release plugin causes trouble there, falling back to 1.9 costs one slice, not the whole app.
2. **Tests on `bun:test`**: fine to leave `node:test`?
3. **Vite** for dev server and build: Bun's own bundler can't compile Solid's JSX without extra plugins, while Vite is what Solid's own tooling is built around.
