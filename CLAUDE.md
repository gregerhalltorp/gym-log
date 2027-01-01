# Gym log: notes for Claude

## Working together

- When something goes wrong in git or GitHub (merge conflicts, failed workflows, tangled history), don't fix it straight away. Explain what you see and, if asked, give hints or options. Let Greger work it out first, and step in only when he asks.

## Commits

- Don't add links to Claude sessions (`Claude-Session: …`) to commit messages.

## Branches and releases

- `dev` is the default branch. Commit work to `dev`; releases happen by merging `dev` into `main`.
- Every push to `main` runs `.github/workflows/release.yml`: it bumps the version, deploys to GitHub Pages, and creates a tag and GitHub release.
- Versions are semver. Each release bumps the patch number by default. Put `#minor` or `#major` in a commit message or PR title to bump that part instead.

## Code

- **One repo, three parts** (see `docs/architecture.md`): `apps/web` (the app), `apps/server` (the server) and `packages/core` (what both use). The app and the server never import each other; core imports neither, nor any package. Later `apps/android` in Kotlin and `apps/ios` in Swift, no cross-platform framework.
- **Logic lives on the server, presentation in the apps,** as far as possible. A rule goes in an app only if it's needed offline.
- TypeScript (strict), built with Vite, run and tested with Bun. See `docs/stack.md`.
  - From the top folder: `bun install`, then `bun run dev`, `bun run server`, `bun run test`, `bun run typecheck`, `bun run build` (into `apps/web/dist/`), or `bun run check` for lint, types, tests and build. Plain `bun test` works inside a part.
  - **Biome** decides how the code looks: run `bun run format` before committing; `test.yml` fails otherwise. Rules that are off have their reason in `biome.jsonc`. One `const` per variable.
  - No non-null assertions (`x!`) in running code: check for it, or change the types so it can't be missing. Tests may use them.
  - Dependencies are pinned to exact versions and listed in the part that uses them; `bun.lock` is committed. The app's only runtime dependencies are `solid-js`, `@solidjs/web`, `@solidjs/router` and `openapi-fetch`.
  - **The API is described once,** as Zod schemas in `apps/server/src/api/schemas.ts`. After a change there or in `routes/`, run `bun run api`, which writes `packages/api`; never edit that by hand. `docs/api-versions.md` says what to do with a breaking change. Until the first app is in a store `/v1` may change freely: raise `API` and `OLDEST` in `api/versions.ts`.
- The app is being renamed from Gym log to Träna (`trana` where ä causes trouble). New things get the new name; see `docs/plan.md` for what needs care in the app.
- No keys or secrets, in the repo or anywhere else: see `docs/google-cloud.md`. Changes in `infra/` are applied by Greger.
- **Solid 2.0** for every screen (see `docs/stack.md` for how it's set up). Solid 2 differs from most examples online; `apps/web/node_modules/solid-js/CHEATSHEET.md` is the reference.
- **Vertical slices** in `apps/web` (paths here are inside it; see `docs/architecture.md`): each feature lives in `src/features/<slice>/`. The app's shared code is in `src/shared/` (the slice contract in `context.ts`), data types in `@trana/core/types`, and `src/styles/` (`base.css` tokens, `components.css` building blocks). The shell is `src/main.tsx` (entry), `src/start.tsx` (wiring), `src/routes.tsx` (URLs, see `docs/routing.md`) and `src/App.tsx` (the root component).
  - Every slice has the same file roles: `index.ts` (public API), `<Slice>.tsx` (the screen, PascalCase; smaller components may sit beside it), rules files such as `session.ts` with tests, and `<slice>.css` imported by the screen. Screens also have component tests (`<Slice>.test.tsx`); `test/fake-context.ts` gives them a context and `test/screen.tsx` shows a screen the way the router does; `test/app.test.tsx` tests the whole app with its routes.
  - Tests are in a `tests/` folder inside the folder they test; `apps/web/test/` has the whole-app tests and helpers, and `@trana/core/testing` made-up data.
  - **Tests always clean up after themselves,** after each test or after the file: what's on the page, storage, timers, listeners, the clock, anything replaced (`spyOn` with `mock.restore()`). Clean up in `afterEach`/`afterAll`, never at the end of the test (it isn't reached if the test fails) or before the next one. No test relies on setup from another file: rather repeat it. `packages/core/src/testing/left-behind.ts` fails a test that leaves something, in every part, and `apps/web/test/left-behind.ts` adds what's on the page. They look after each test, so what's set up in a test or `beforeEach` has to go in `afterEach`.
  - **A test never depends on today's date.** Dates in another year are shown with the year, so a test that reads a date on screen sets the clock (`setSystemTime`) in `beforeEach`. Several failed when 2027 began.
  - Now and then, run `bun test --randomize` inside each part: it finds tests that depend on their order. It prints a seed; `--seed=<it>` repeats that order.
  - Lists and tables that are shared (`MUSCLES`, `PROFILES`, the catalogue) are wrapped in `frozen()`, so changing one by mistake throws.
  - Other slices import a slice only as `@features/<slice>`; the app's shared code as `@shared/<file>`, core as `@trana/core/<file>`. The first two are aliases, `paths` in `apps/web/tsconfig.json` (Vite and Bun read them). Inside a slice, use relative imports. `src/shared/` never imports from `src/features/`.
  - Each screen slice's `create(ctx)` runs once at start and returns `{ View, leave(), reset() }`; state lives in `create`, so it survives the router removing `View`. Slices talk through `ctx` (`data`, `update`, `replaceData`, `navigate`, `toast`, `flush`) and never import the router.
  - The data is one Solid store: read it with `ctx.data()` (reactive), change it only with `ctx.update(d => …)`, which also saves.
  - Modules don't touch the page when imported; only `main.tsx` starts anything.
  - Rules are pure functions with tests; screen files hold DOM code only.
  - Slice CSS uses the tokens from `src/styles/base.css`, never its own colours. A building block a second slice needs moves to `src/styles/components.css`.
  - `test/architecture.test.ts`, in the top folder, checks these rules and those for the parts.
- The service worker is a template (`apps/web/src/service-worker/sw.js`); `apps/web/scripts/build-sw.ts` fills in the version and the list of built files after `vite build`. The version comes from `APP_VERSION` (set by the release workflow; `dev` locally).
- CI (`test.yml`) runs Biome, type checking, tests and the build on every push to `dev`; the release does the same, except Biome, before deploying `apps/web/dist/`.
- Don't commit real workout data (the repo is public); test fixtures are made up. The same goes for anyone's injuries or other health information, also in docs.
- Build for anyone who might use the app, not just Greger: general rules in the catalogue and the code, personal things in the user's own data.
- Exercises that come with the app are in `packages/core/src/catalogue.json`, scored by `docs/exercise-scoring.md`.
