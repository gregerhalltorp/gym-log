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

- TypeScript (strict), built with Vite, run and tested with Bun. See `docs/stack.md`.
  - `bun install`, then `bun run dev` (dev server), `bun test`, `bun run typecheck`, `bun run build` (into `dist/`), or `bun run check` for all three.
  - Dependencies are pinned to exact versions; `bun.lock` is committed. The app's only runtime dependencies are `solid-js`, `@solidjs/web` and `@solidjs/router`; the server (`server/`) adds `@anthropic-ai/sdk`, `@google-cloud/firestore` and `jose`, and the app never imports those.
- The app is being renamed from Gym log to Träna (`trana` where ä causes trouble). New things get the new name; see `docs/plan.md` for what needs care in the app.
- No keys or secrets, in the repo or anywhere else: see `docs/google-cloud.md`. Changes in `infra/` are applied by Greger.
- **Solid 2.0** for every screen (see `docs/stack.md` for how it's set up). Solid 2 differs from most examples online; `node_modules/solid-js/CHEATSHEET.md` is the reference.
- **Vertical slices** (see `docs/architecture.md`): each feature lives in `src/features/<slice>/`. Shared code is in `src/shared/` (data types in `types.ts`, the slice contract in `context.ts`) and `src/styles/` (`base.css` tokens, `components.css` building blocks). The shell is `src/main.tsx` (entry), `src/start.tsx` (wiring), `src/routes.tsx` (URLs, see `docs/routing.md`) and `src/App.tsx` (the root component).
  - Every slice has the same file roles: `index.ts` (public API), `<Slice>.tsx` (the screen, PascalCase; smaller components may sit beside it), rules files such as `session.ts` with tests, and `<slice>.css` imported by the screen. Screens also have component tests (`<Slice>.test.tsx`); `test/fake-context.ts` gives them a context and `test/screen.tsx` shows a screen the way the router does; `test/app.test.tsx` tests the whole app with its routes.
  - Tests are in a `tests/` folder inside the folder they test; `test/` at the top has the whole-app tests and shared helpers.
  - Other slices import a slice only as `@features/<slice>`; shared code as `@shared/<file>`. The aliases live in one place, `paths` in `tsconfig.json` (Vite and Bun read it). Inside a slice, use relative imports. `src/shared/` never imports from `src/features/`.
  - Each screen slice's `create(ctx)` runs once at start and returns `{ View, leave(), reset() }`; state lives in `create`, so it survives the router removing `View`. Slices talk through `ctx` (`data`, `update`, `replaceData`, `navigate`, `toast`, `flush`) and never import the router.
  - The data is one Solid store: read it with `ctx.data()` (reactive), change it only with `ctx.update(d => …)`, which also saves.
  - Modules don't touch the page when imported; only `main.tsx` starts anything.
  - Rules are pure functions with tests; screen files hold DOM code only.
  - Slice CSS uses the tokens from `src/styles/base.css`, never its own colours. A building block a second slice needs moves to `src/styles/components.css`.
  - `test/architecture.test.ts` checks these rules.
- The service worker is a template (`src/service-worker/sw.js`); `scripts/build-sw.ts` fills in the version and the list of built files after `vite build`. The version comes from `APP_VERSION` (set by the release workflow; `dev` locally).
- CI (`test.yml`) runs type checking, tests and the build on every push to `dev`; the release does the same before deploying `dist/`.
- Don't commit real workout data (the repo is public); test fixtures are made up. The same goes for anyone's injuries or other health information, also in docs.
- Build for anyone who might use the app, not just Greger: general rules in the catalogue and the code, personal things in the user's own data.
- Exercises that come with the app are in `src/shared/catalogue.json`, scored by `docs/exercise-scoring.md`.
