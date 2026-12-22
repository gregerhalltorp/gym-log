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
  - Dependencies are pinned to exact versions; `bun.lock` is committed. The only runtime dependencies are `solid-js` and `@solidjs/web`.
- **Solid 2.0** for screens, one slice at a time (see `docs/stack.md` for which are done and how it's set up). Solid 2 differs from most examples online; `node_modules/solid-js/CHEATSHEET.md` is the reference.
- **Vertical slices** (see `docs/architecture.md`): each feature lives in `src/features/<slice>/`. Shared code is in `src/shared/` (data types in `types.ts`, the slice contract in `context.ts`) and `src/styles/` (`base.css` tokens, `components.css` building blocks). `src/app.ts` is the shell.
  - Every slice has the same file roles: `index.ts` (public API), `<Slice>.ts` or `<Slice>.tsx` (the screen, PascalCase; a Solid screen may have smaller components beside it), rules files such as `session.ts` with a `.test.ts` beside them, and `<slice>.css` imported by the screen. Solid screens also have component tests (`<Slice>.test.tsx`).
  - Other slices import a slice only as `@features/<slice>`; shared code as `@shared/<file>`. Inside a slice, use relative imports. `src/shared/` never imports from `src/features/`.
  - Each slice's `mount(ctx)` returns `{ show(params), hide(), reset() }`; slices talk through `ctx` (`data`, `update`, `replaceData`, `navigate`, `toast`, `flush`).
  - The data is one Solid store: read it with `ctx.data()` (reactive), change it only with `ctx.update(d => …)`, which also saves.
  - Modules don't touch the page when imported; DOM work happens inside `mount` and the functions it sets up.
  - Rules are pure functions with tests; screen files hold DOM code only.
  - Slice CSS uses the tokens from `src/styles/base.css`, never its own colours. A building block a second slice needs moves to `src/styles/components.css`.
  - `test/architecture.test.ts` checks these rules.
- The service worker is a template (`src/service-worker/sw.js`); `scripts/build-sw.ts` fills in the version and the list of built files after `vite build`. The version comes from `APP_VERSION` (set by the release workflow; `dev` locally).
- CI (`test.yml`) runs type checking, tests and the build on every push to `dev`; the release does the same before deploying `dist/`.
- Don't commit real workout data (the repo is public); test fixtures are made up.
