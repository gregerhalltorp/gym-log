// Shared data basics: schema, fixed lists, ids, and lookups that several slices use.
// Pure functions only. See docs/data-model.md.

export const SCHEMA = 2;

export const MUSCLES = ['chest', 'front-delts', 'side-delts', 'rear-delts', 'triceps', 'biceps', 'forearms', 'grip',
  'lats', 'upper-back', 'traps', 'lower-back', 'abs', 'obliques', 'hip-flexors', 'glutes', 'quads', 'hamstrings',
  'adductors', 'calves'];
export const PATTERNS = ['squat', 'lunge', 'hinge', 'horizontal-push', 'vertical-push', 'horizontal-pull',
  'vertical-pull', 'carry', 'trunk-flexion', 'anti-extension', 'anti-rotation', 'anti-lateral-flexion', 'isolation'];
export const MEASURES = ['reps', 'time', 'distance'];

export const clone = o => JSON.parse(JSON.stringify(o));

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

/* ---------- Sessions ---------- */

export const entryHasData = e => !!(e && !e.skipped && e.sets && e.sets.some(s => s.w != null || s.r != null));
export const sessionHasData = s => !!(s && s.entries && s.entries.some(e => entryHasData(e) || e.skipped || e.note));

/** Sessions newest first (by date, then id). */
export function sessionsNewestFirst(data) {
  return Object.values(data.sessions).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

/** Entries in the program's slot order, then any others (removed slots, extras) in logged order. */
export function orderedEntries(data, session) {
  const p = data.programs[session.program];
  const order = p ? p.slots.map(s => s.id) : [];
  const rank = e => { const i = order.indexOf(e.slot); return i < 0 ? order.length : i; };
  return session.entries.map((e, i) => ({ e, i })).sort((a, b) => rank(a.e) - rank(b.e) || a.i - b.i).map(x => x.e);
}
