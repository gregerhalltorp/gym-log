// Gym log data model, version 2. Pure functions only: no screen, no storage.
// See docs/data-model.md for the design.

import { SEED_EXERCISES, V1_NAMES, V1_DEFAULT_PROGRAM } from './seed.js';

export const SCHEMA = 2;
export const SIMILARITY_THRESHOLD = 0.85;

export const MUSCLES = ['chest', 'front-delts', 'side-delts', 'rear-delts', 'triceps', 'biceps', 'forearms', 'grip',
  'lats', 'upper-back', 'traps', 'lower-back', 'abs', 'obliques', 'hip-flexors', 'glutes', 'quads', 'hamstrings',
  'adductors', 'calves'];
export const PATTERNS = ['squat', 'lunge', 'hinge', 'horizontal-push', 'vertical-push', 'horizontal-pull',
  'vertical-pull', 'carry', 'trunk-flexion', 'anti-extension', 'anti-rotation', 'anti-lateral-flexion', 'isolation'];
export const MEASURES = ['reps', 'time', 'distance'];

const clone = o => JSON.parse(JSON.stringify(o));

/* ---------- Ids ---------- */

export function slugify(name) {
  const s = String(name || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s || 'item';
}

/** A slug for `name` that isn't a key of `taken` (an object or a Set). */
export function uniqueId(name, taken) {
  const has = id => (taken instanceof Set ? taken.has(id) : Object.prototype.hasOwnProperty.call(taken, id));
  const base = slugify(name);
  if (!has(base)) return base;
  for (let n = 2; ; n++) if (!has(`${base}-${n}`)) return `${base}-${n}`;
}

export const sessionId = (date, programId) => `${date}_${programId}`;

/* ---------- Data ---------- */

export function emptyData() {
  return { schema: SCHEMA, exercises: {}, programs: {}, sessions: {}, settings: {} };
}

/** Starting data for a new install: the seed exercise bank and the original program. */
export function seedData() {
  return upgradeV1({ program: clone(V1_DEFAULT_PROGRAM), sessions: {} });
}

export function programList(data, { includeArchived = false } = {}) {
  return Object.values(data.programs)
    .filter(p => includeArchived || !p.archived)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
}

export function exerciseList(data, { includeArchived = false } = {}) {
  return Object.values(data.exercises)
    .filter(e => includeArchived || !e.archived)
    .sort((a, b) => a.name.localeCompare(b.name));
}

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

export const entryHasData = e => !!(e && !e.skipped && e.sets && e.sets.some(s => s.w != null || s.r != null));
export const sessionHasData = s => !!(s && s.entries && s.entries.some(e => entryHasData(e) || e.skipped || e.note));

/** Sessions newest first (by date, then id). */
export function sessionsNewestFirst(data) {
  return Object.values(data.sessions).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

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

/** Entries in the program's slot order, then any others (removed slots, extras) in logged order. */
export function orderedEntries(data, session) {
  const p = data.programs[session.program];
  const order = p ? p.slots.map(s => s.id) : [];
  const rank = e => { const i = order.indexOf(e.slot); return i < 0 ? order.length : i; };
  return session.entries.map((e, i) => ({ e, i })).sort((a, b) => rank(a.e) - rank(b.e) || a.i - b.i).map(x => x.e);
}

/** Switch an entry to another exercise, keeping the sets typed so far. */
export function pickExercise(data, entry, exId) {
  const ex = data.exercises[exId];
  entry.exercise = exId;
  entry.name = ex ? ex.name : exId;
  return entry;
}

/* ---------- Text ---------- */

export const fmtNum = n => (n == null ? '' : String(n).replace('.', ','));
export const parseNum = v => { const s = String(v ?? '').trim().replace(',', '.'); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
export const unitLabel = ex => (ex && ex.measure === 'time' ? 's' : ex && ex.measure === 'distance' ? 'm' : 'reps');
export const weightLabel = ex => (ex && ex.load === 'per-hand' ? 'kg/hand' : 'kg');

/** "55 kg × 9 / 7 / 6 / 6", "24 kg/hand × 30 / 35 m", "10 / 10 / 10". */
export function summarize(entry, ex) {
  const sets = (entry.sets || []).filter(s => s.w != null || s.r != null);
  if (!sets.length) return '';
  const ws = sets.map(s => s.w), rs = sets.map(s => s.r);
  let w = '';
  if (ws.some(v => v != null)) w = (ws.every(v => v === ws[0]) ? fmtNum(ws[0]) : ws.map(v => (v == null ? '–' : fmtNum(v))).join(' / ')) + ' ' + weightLabel(ex);
  const u = ex && ex.measure === 'time' ? ' s' : ex && ex.measure === 'distance' ? ' m' : '';
  const r = rs.some(v => v != null) ? rs.map(v => (v == null ? '–' : fmtNum(v))).join(' / ') + u : '';
  return [w, r].filter(Boolean).join(' × ');
}

/** Seconds to rest, read from free text like "2–3 min" or "60–90 s"; 0 if none. */
export function restSeconds(text) {
  const m = String(text || '').match(/(\d+)/);
  if (!m) return 0;
  return /min/.test(text) ? +m[1] * 60 : +m[1];
}

/* ---------- Upgrading version 1 ---------- */

const V1_DAY_ORDER = ['A', 'B', 'C'];
const v1Measure = u => (u === 's' ? 'time' : u === 'm' ? 'distance' : 'reps');

/**
 * Upgrade version 1 data ({ program: { days }, sessions, lastBackup? }) to version 2.
 * Exercises are matched by name (see V1_NAMES); anything unknown becomes a new exercise
 * with no pattern or muscles yet. Past entries whose exercise isn't in any program are archived.
 */
export function upgradeV1(v1) {
  const data = emptyData();
  for (const e of SEED_EXERCISES) data.exercises[e.id] = clone(e);
  const days = (v1.program && v1.program.days) || {};

  const findOrCreate = (name, from, archived) => {
    const known = V1_NAMES[String(name).trim().toLowerCase()];
    if (known) return known;
    const byName = Object.values(data.exercises).find(e => e.name.toLowerCase() === String(name).trim().toLowerCase());
    if (byName) return { slot: byName.id, log: byName.id };
    const id = uniqueId(name, data.exercises);
    data.exercises[id] = { id, name: String(name).trim(), measure: v1Measure(from && from.unit), weighted: from ? from.weighted !== false : true,
      load: /per hand/i.test(name) ? 'per-hand' : 'total', pattern: null, muscles: [], notes: '', archived: !!archived };
    return { slot: id, log: id };
  };

  // Programs: one per day, slots s1, s2… in order.
  const slotMap = {}; // `${day}:${v1 id}` -> { program, slot }
  const dayKeys = [...V1_DAY_ORDER.filter(k => days[k]), ...Object.keys(days).filter(k => !V1_DAY_ORDER.includes(k))];
  const programOf = {};
  dayKeys.forEach((k, order) => {
    const day = days[k];
    const pid = uniqueId(day.name || `Day ${k}`, data.programs);
    programOf[k] = pid;
    const slots = (day.exercises || []).map((x, i) => {
      const exId = findOrCreate(x.name, x, false).slot;
      if (data.exercises[exId]) data.exercises[exId].archived = false;
      const slot = { id: `s${i + 1}`, exercise: exId, sets: +x.sets || 3, reps: String(x.reps ?? ''), rest: String(x.rest ?? ''), hint: '' };
      slotMap[`${k}:${x.id}`] = { program: pid, slot: slot.id, v1: x };
      return slot;
    });
    data.programs[pid] = { id: pid, name: day.name || `Day ${k}`, order, slots, archived: false };
  });

  // Sessions. Programs were done first, so a name that's still unknown here is only in
  // history: its new exercise is archived.
  for (const old of Object.values(v1.sessions || {})) {
    if (!old || !old.date || !old.day || !programOf[old.day]) continue;
    const pid = programOf[old.day];
    const order = (days[old.day].exercises || []).map(x => x.id);
    const keys = Object.keys(old.entries || {}).sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib);
    });
    const entries = [];
    for (const k of keys) {
      const e = old.entries[k] || {};
      const map = slotMap[`${old.day}:${k}`];
      const name = e.name || (map && map.v1.name) || k;
      const exId = findOrCreate(name, map && map.v1, true).log;
      const sets = (e.sets || []).map(s => ({ w: s.w ?? null, r: s.r ?? null }));
      const hasSets = sets.some(s => s.w != null || s.r != null);
      const skipped = !hasSets && /^\s*skipped\s*$/i.test(e.note || '');
      entries.push({ slot: map ? map.slot : null, exercise: exId, name, sets, note: skipped ? '' : (e.note || ''), skipped });
    }
    const id = sessionId(old.date, pid);
    data.sessions[id] = { id, date: old.date, program: pid, programName: data.programs[pid].name, entries,
      finished: old.updated || Date.parse(old.date + 'T12:00:00'), updated: old.updated || Date.parse(old.date + 'T12:00:00') };
  }
  if (v1.lastBackup) data.settings.lastBackup = v1.lastBackup;
  return data;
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
