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

- Plain HTML, CSS and JavaScript, with no build step: `index.html` (markup), `css/styles.css`, `js/app.js` (an ES module), `sw.js` (service worker).
- Keep the placeholders `const VERSION = 'gym-log-dev';` in `sw.js` and `Version dev` in `index.html` as they are. The release workflow replaces them and fails if they're missing.
- When adding a file the app needs offline, add it to `SHELL` in `sw.js`.
