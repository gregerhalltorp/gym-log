// Backup files: what's written on export, and reading and merging an imported file.
// Pure functions only.

import { SCHEMA, clone } from '@shared/data';
import { limitKey } from '@shared/limits';
import { fillFields } from '@shared/catalogue';
import { upgradeV1 } from '@shared/upgrade';
import type { Data, V1Data } from '@shared/types';

export interface BackupFile { app: 'gym-log'; schema: 2; exported: string; data: Data }

/** A backup file's contents for `data`. */
export function backupOf(data: Data, now: Date = new Date()): BackupFile {
  return { app: 'gym-log', schema: SCHEMA, exported: now.toISOString(), data };
}

/**
 * Read a parsed backup file. Accepts version 2 ({ app, schema: 2, data }) and version 1
 * ({ app, version: 1, program, sessions }). Returns version 2 data, or throws an Error with a reason.
 */
export function readBackup(obj: unknown): Data {
  const o = obj as Record<string, unknown> | null;
  if (!o || o.app !== 'gym-log') throw new Error('not a Gym log backup');
  if (o.schema === 2) {
    const d = o.data as Data | undefined;
    if (!d || typeof d.exercises !== 'object' || typeof d.programs !== 'object' || typeof d.sessions !== 'object') throw new Error('backup is incomplete');
    return clone(d);
  }
  if (o.version === 1 && o.sessions && typeof o.sessions === 'object') return upgradeV1(o as V1Data);
  throw new Error('backup is from an unknown version');
}

/** Merge imported data into current data: same ids are replaced by the imported ones. Returns a new object. */
export function mergeData(current: Data, incoming: Data): Data {
  const out = clone(current);
  Object.assign(out.exercises, clone(incoming.exercises || {}));
  fillFields(out.exercises); // an older backup lacks the newer fields
  Object.assign(out.programs, clone(incoming.programs || {}));
  Object.assign(out.sessions, clone(incoming.sessions || {}));
  const theirs = clone(incoming.limits || []), keys = new Set(theirs.map(l => limitKey(l.on)));
  if (theirs.length) out.limits = [...(out.limits || []).filter(l => !keys.has(limitKey(l.on))), ...theirs];
  return out;
}
