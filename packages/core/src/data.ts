// Shared data basics: schema, fixed lists, ids, and lookups that several slices use.
// Pure functions only. See docs/data-model.md.

import type {
  Data,
  Entry,
  Equipment,
  Exercise,
  Joint,
  Measure,
  Muscle,
  Pattern,
  Position,
  Program,
  Session,
} from './types';

export const SCHEMA = 2;

export const MUSCLES: readonly Muscle[] = [
  'chest',
  'front-delts',
  'side-delts',
  'rear-delts',
  'triceps',
  'biceps',
  'forearms',
  'grip',
  'lats',
  'upper-back',
  'traps',
  'lower-back',
  'abs',
  'obliques',
  'hip-flexors',
  'glutes',
  'quads',
  'hamstrings',
  'adductors',
  'calves',
];
export const PATTERNS: readonly Pattern[] = [
  'squat',
  'lunge',
  'hinge',
  'horizontal-push',
  'vertical-push',
  'horizontal-pull',
  'vertical-pull',
  'carry',
  'trunk-flexion',
  'anti-extension',
  'anti-rotation',
  'anti-lateral-flexion',
  'rotation',
  'jump',
  'isolation',
];
export const EQUIPMENT: readonly Equipment[] = [
  'barbell',
  'rack',
  'bench',
  'dumbbells',
  'kettlebell',
  'cable',
  'machine',
  'trap-bar',
  'pull-up-bar',
  'dip-bars',
  'landmine',
  'bands',
  'suspension',
  'ball',
  'ab-wheel',
];
export const JOINTS: readonly Joint[] = [
  'shoulder',
  'elbow',
  'wrist',
  'lower-back',
  'hip',
  'knee',
  'ankle',
];
export const POSITIONS: readonly Position[] = [
  'hanging',
  'arms-overhead',
  'arms-back',
  'wrists-bent-back',
  'bent-forward',
  'back-rounding',
  'twisting',
  'deep-knee-bend',
  'kneeling',
  'jumping',
  'held-still',
];
export const MEASURES: readonly Measure[] = ['reps', 'time', 'distance'];

/** A deep copy of plain JSON data. */
export const clone = <T>(o: T): T => JSON.parse(JSON.stringify(o)) as T;

/* ---------- Ids ---------- */

export function slugify(name: string): string {
  const s = String(name || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'item';
}

/** A slug for `name` that isn't already taken (keys of an object, or a Set). */
export function uniqueId(name: string, taken: Record<string, unknown> | Set<string>): string {
  const has = (id: string) => (taken instanceof Set ? taken.has(id) : Object.hasOwn(taken, id));
  const base = slugify(name);
  if (!has(base)) return base;
  for (let n = 2; ; n++) if (!has(`${base}-${n}`)) return `${base}-${n}`;
}

export const sessionId = (date: string, programId: string, n = 1): string =>
  `${date}_${programId}${n > 1 ? `_${n}` : ''}`;

/** 1 for the first session of a program on a date, 2 for the second… (dates and program ids have no "_"). */
export const sessionNumber = (id: string): number => Number(id.split('_')[2]) || 1;

/* ---------- Data ---------- */

export function emptyData(): Data {
  return { schema: 2, exercises: {}, programs: {}, sessions: {}, settings: {} };
}

export function programList<P extends Pick<Program, 'order' | 'name' | 'archived'>>(
  data: { programs: Record<string, P> },
  { includeArchived = false } = {},
): P[] {
  return Object.values(data.programs)
    .filter((p) => includeArchived || !p.archived)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
}

/** A program that has to be there; throws if it isn't. */
export function programIn(data: Pick<Data, 'programs'>, id: string): Program {
  const p = data.programs[id];
  if (!p) throw new Error(`There is no program "${id}".`);
  return p;
}

export function exerciseList(
  data: Pick<Data, 'exercises'>,
  { includeArchived = false } = {},
): Exercise[] {
  return Object.values(data.exercises)
    .filter((e) => includeArchived || !e.archived)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/* ---------- Sessions ---------- */

/** Has at least one logged set and isn't skipped. */
export const entryHasData = (e: Entry | undefined): boolean =>
  !!(e && !e.skipped && e.sets?.some((s) => s.w != null || s.r != null));

/** Worth saving: something logged, skipped or noted. */
export const sessionHasData = (s: Session | undefined): boolean =>
  !!s?.entries?.some((e) => entryHasData(e) || e.skipped || e.note);

/** Sessions newest first (by date, then id). */
export function sessionsNewestFirst(data: Pick<Data, 'sessions'>): Session[] {
  return Object.values(data.sessions).sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id, 'en', { numeric: true }),
  );
}

/** Entries in the program's slot order, then any others (removed slots, extras) in logged order. */
export function orderedEntries<E extends { slot: string | null }>(
  data: Pick<Data, 'programs'>,
  session: { program: string; entries: E[] },
): E[] {
  const p = data.programs[session.program];
  const order = p ? p.slots.map((s) => s.id) : [];
  const rank = (e: E) => {
    const i = e.slot == null ? -1 : order.indexOf(e.slot);
    return i < 0 ? order.length : i;
  };
  return session.entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => rank(a.e) - rank(b.e) || a.i - b.i)
    .map((x) => x.e);
}
