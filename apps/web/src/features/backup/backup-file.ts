// Backup files: what's written on export, and reading and merging an imported file.
// Pure functions only.

import { fillFields } from '@trana/core/catalogue';
import { clone, renewSessions, SCHEMA } from '@trana/core/data';
import { limitKey } from '@trana/core/limits';
import type { Data } from '@trana/core/types';

export interface BackupFile {
  app: 'gym-log';
  schema: 2;
  exported: string;
  data: Data;
}

/** A backup file's contents for `data`. */
export function backupOf(data: Data, now: Date = new Date()): BackupFile {
  return { app: 'gym-log', schema: SCHEMA, exported: now.toISOString(), data };
}

/**
 * Read a parsed backup file ({ app, schema, data }). Returns its data, or throws an Error with a reason.
 */
export function readBackup(obj: unknown): Data {
  const o = obj as Record<string, unknown> | null;
  if (o?.app !== 'gym-log') throw new Error('not a Gym log backup');
  if (o.schema !== SCHEMA) throw new OtherVersion('backup is from another version of the app');
  const d = o.data as Data | undefined;
  if (
    !d ||
    typeof d.exercises !== 'object' ||
    typeof d.programs !== 'object' ||
    typeof d.sessions !== 'object'
  )
    throw new Error('backup is incomplete');
  return renewSessions(clone(d));
}

/** Thrown for a backup this version of the app can't read. */
export class OtherVersion extends Error {}

/** Merge imported data into current data: same ids are replaced by the imported ones. Returns a new object. */
export function mergeData(current: Data, incoming: Data): Data {
  const out = clone(current);
  Object.assign(out.exercises, clone(incoming.exercises || {}));
  fillFields(out.exercises); // an older backup lacks the newer fields
  Object.assign(out.programs, clone(incoming.programs || {}));
  Object.assign(out.sessions, clone(incoming.sessions || {}));
  const theirs = clone(incoming.limits || []);
  const keys = new Set(theirs.map((l) => limitKey(l.on)));
  if (theirs.length)
    out.limits = [...(out.limits || []).filter((l) => !keys.has(limitKey(l.on))), ...theirs];
  return out;
}
