// Backup files: what's written on export, and reading and merging an imported file.
// Pure functions only.

import { SCHEMA, clone } from '../../shared/data.js';
import { upgradeV1 } from '../../shared/upgrade.js';

/** A backup file's contents for `data`. */
export function backupOf(data, now = new Date()) {
  return { app: 'gym-log', schema: SCHEMA, exported: now.toISOString(), data };
}

/**
 * Read a parsed backup file. Accepts version 2 ({ app, schema: 2, data }) and version 1
 * ({ app, version: 1, program, sessions }). Returns version 2 data, or throws an Error with a reason.
 */
export function readBackup(obj) {
  if (!obj || obj.app !== 'gym-log') throw new Error('not a Gym log backup');
  if (obj.schema === 2) {
    const d = obj.data;
    if (!d || typeof d.exercises !== 'object' || typeof d.programs !== 'object' || typeof d.sessions !== 'object') throw new Error('backup is incomplete');
    return clone(d);
  }
  if (obj.version === 1 && obj.sessions && typeof obj.sessions === 'object') return upgradeV1(obj);
  throw new Error('backup is from an unknown version');
}

/** Merge imported data into current data: same ids are replaced by the imported ones. Returns a new object. */
export function mergeData(current, incoming) {
  const out = clone(current);
  for (const k of ['exercises', 'programs', 'sessions']) Object.assign(out[k], clone(incoming[k] || {}));
  return out;
}
