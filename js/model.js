// Transitional: re-exports the rules from their new homes until app.js is split into
// slices (docs/architecture.md). Removed in the next step.
export * from './shared/data.js';
export * from './shared/format.js';
export { upgradeV1, seedData } from './shared/upgrade.js';
export * from './features/exercises/alternatives.js';
export * from './features/train/session.js';
export * from './features/backup/backup-file.js';
