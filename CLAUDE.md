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

- Plain HTML, CSS and JavaScript, with no build step and no dependencies.
- **Vertical slices** (see `docs/architecture.md`): each feature lives in `js/features/<slice>/` with its screen, rules, tests and CSS. Shared code is in `js/shared/` and `css/` (`base.css` tokens, `components.css` building blocks). `js/app.js` is the shell.
  - Other slices use a slice only through its `index.js`. `js/shared/` never imports from `js/features/`.
  - Each slice's `mount(ctx)` returns `{ show(params), hide(), reset() }`; slices talk through `ctx` (`data`, `save`, `replaceData`, `navigate`, `toast`, `flush`).
  - Modules don't touch the page when imported; DOM work happens inside `mount` and the functions it sets up.
  - Rules are pure functions in their own file with a `.test.js` beside it; screen files hold DOM code only.
  - Slice CSS uses the tokens from `css/base.css`, never its own colours. A building block a second slice needs moves to `css/components.css`.
  - `test/architecture.test.js` checks these rules.
- Tests: `node --test` (Node 22, built-in test runner) finds every `*.test.js`. They run on every push to `dev` and before every release.
- Keep the placeholders `const VERSION = 'gym-log-dev';` in `sw.js` and `Version dev` in `index.html` as they are. The release workflow replaces them and fails if they're missing.
- Every file the app loads must be in `SHELL` in `sw.js` (the architecture test checks it), and every slice stylesheet linked from `index.html`.
- Don't commit real workout data (the repo is public); test fixtures are made up.
