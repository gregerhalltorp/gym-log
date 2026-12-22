// Transitional: rules not yet moved into their slices, plus re-exports of shared/.
// Removed once every slice imports from its new home (docs/architecture.md).

import { SCHEMA, clone, sessionId, programList, sessionsNewestFirst, entryHasData } from './shared/data.js';
import { upgradeV1 } from './shared/upgrade.js';

export * from './shared/data.js';
export * from './shared/format.js';
export { upgradeV1, seedData } from './shared/upgrade.js';

export const SIMILARITY_THRESHOLD = 0.85;

/* ---------- Alternatives and progression ---------- */

const profile = ex => {
  const m = {};
  for (const { muscle, activation } of ex.muscles || []) m[muscle] = (m[muscle] || 0) + (+activation || 0);
  return m;
};

/** Cosine similarity of two exercises' activation profiles, 0–1. */
export function similarity(a, b) {
  const pa = profile(a), pb = profile(b);
  let dot = 0, na = 0, nb = 0;
  for (const k in pa) { na += pa[k] ** 2; if (k in pb) dot += pa[k] * pb[k]; }
  for (const k in pb) nb += pb[k] ** 2;
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** Muscles an exercise works at 4 or 5; if none, the ones it works hardest. */
export function mainMuscles(ex) {
  const p = profile(ex), vals = Object.values(p);
  if (!vals.length) return [];
  const strong = Object.keys(p).filter(k => p[k] >= 4);
  if (strong.length) return strong;
  const top = Math.max(...vals);
  return Object.keys(p).filter(k => p[k] === top);
}

const intensityOn = (ex, muscles) => { const p = profile(ex); return muscles.reduce((s, m) => s + (p[m] || 0), 0); };

/**
 * Alternatives to an exercise: same movement pattern and a similar enough muscle profile.
 * Each comes with `similarity` and `direction` ('softer' | 'harder' | 'similar') relative to `exId`,
 * sorted by similarity, highest first. Archived exercises are left out.
 */
export function alternatives(data, exId, threshold = SIMILARITY_THRESHOLD) {
  const base = data.exercises[exId];
  if (!base || !base.pattern) return [];
  const main = mainMuscles(base), baseLoad = intensityOn(base, main);
  const out = [];
  for (const ex of Object.values(data.exercises)) {
    if (ex.id === exId || ex.archived || ex.pattern !== base.pattern) continue;
    const sim = similarity(base, ex);
    if (sim < threshold) continue;
    const load = intensityOn(ex, main);
    out.push({ id: ex.id, similarity: Math.round(sim * 100) / 100, direction: load < baseLoad ? 'softer' : load > baseLoad ? 'harder' : 'similar' });
  }
  return out.sort((a, b) => b.similarity - a.similarity || a.id.localeCompare(b.id));
}

/* ---------- Sessions ---------- */

/** The active program done least recently; programs never done come first, in their order. */
export function upNext(data) {
  const last = {};
  for (const s of Object.values(data.sessions)) if (!last[s.program] || s.date > last[s.program]) last[s.program] = s.date;
  const progs = programList(data);
  if (!progs.length) return null;
  let best = null;
  for (const p of progs) {
    const d = last[p.id] || '';
    if (!best || d < best.d) best = { id: p.id, d };
  }
  return best.id;
}

/** The newest session other than `excludeId` with logged sets for this exercise: { session, entry } or null. */
export function lastFor(data, exId, excludeId) {
  for (const s of sessionsNewestFirst(data)) {
    if (s.id === excludeId) continue;
    const e = s.entries.find(e => e.exercise === exId && entryHasData(e));
    if (e) return { session: s, entry: e };
  }
  return null;
}

/** Which exercise to preselect in a slot: last time's pick in this slot if it's still allowed, else the planned one. */
export function defaultPick(data, programId, slot, excludeId) {
  const allowed = new Set([slot.exercise, ...alternatives(data, slot.exercise).map(a => a.id)]);
  for (const s of sessionsNewestFirst(data)) {
    if (s.id === excludeId || s.program !== programId) continue;
    const e = s.entries.find(e => e.slot === slot.id && entryHasData(e));
    if (e) return allowed.has(e.exercise) && data.exercises[e.exercise] ? e.exercise : slot.exercise;
  }
  return slot.exercise;
}

function newEntry(data, programId, slot, excludeId) {
  const exId = defaultPick(data, programId, slot, excludeId), ex = data.exercises[exId];
  return { slot: slot.id, exercise: exId, name: ex ? ex.name : exId, sets: Array.from({ length: Math.max(1, +slot.sets || 1) }, () => ({ w: null, r: null })), note: '', skipped: false };
}

/** A new, empty session for a program on a date. */
export function newSession(data, date, programId) {
  const p = data.programs[programId], id = sessionId(date, programId);
  return { id, date, program: programId, programName: p ? p.name : programId, entries: p ? p.slots.map(sl => newEntry(data, programId, sl, id)) : [] };
}

/**
 * The session to show for a program and date: the saved one (with entries added for slots
 * that are new in the program), or a new one. Always a copy.
 */
export function openSession(data, date, programId) {
  const id = sessionId(date, programId), saved = data.sessions[id];
  if (!saved) return newSession(data, date, programId);
  const s = clone(saved), p = data.programs[programId];
  if (p) for (const sl of p.slots) if (!s.entries.some(e => e.slot === sl.id)) s.entries.push(newEntry(data, programId, sl, id));
  return s;
}

/** Switch an entry to another exercise, keeping the sets typed so far. */
export function pickExercise(data, entry, exId) {
  const ex = data.exercises[exId];
  entry.exercise = exId;
  entry.name = ex ? ex.name : exId;
  return entry;
}

/* ---------- Backups ---------- */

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
