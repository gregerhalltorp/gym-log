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

/** `o`, with everything in it locked: changing shared data by mistake throws, right there. */
export function frozen<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    Object.values(o).forEach(frozen);
  }
  return o;
}

export const MUSCLES: readonly Muscle[] = frozen([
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
]);
export const PATTERNS: readonly Pattern[] = frozen([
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
]);
export const EQUIPMENT: readonly Equipment[] = frozen([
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
]);
export const JOINTS: readonly Joint[] = frozen([
  'shoulder',
  'elbow',
  'wrist',
  'lower-back',
  'hip',
  'knee',
  'ankle',
]);
export const POSITIONS: readonly Position[] = frozen([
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
]);
export const MEASURES: readonly Measure[] = frozen(['reps', 'time', 'distance']);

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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The same content gives the same text, whatever order the fields were written in. */
export const stableText = (o: unknown): string =>
  JSON.stringify(o, (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );

/** 32 characters that differ for different texts. To compare, not to protect anything. */
export function fingerprint(text: string): string {
  const part = (seed: number): string => {
    let h = seed;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0).toString(16).padStart(8, '0');
  };
  return [0x811c9dc5, 0x1b873593, 0x9e3779b9, 0x2545f491].map(part).join('');
}

/** An id in the same form as a random one, but always the same for the same text. */
function idFrom(text: string): string {
  const h = fingerprint(text);
  // Version 8: "made our own way".
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/**
 * Sessions from before 30 Dec 2026 had the date and program as their id, and no start time.
 * The new id is worked out from the old one, so the same session on two phones, or in a
 * backup that's imported twice, is still one. The same object if there's nothing to do.
 */
export function renewSessions<D extends Pick<Data, 'sessions'>>(data: D): D {
  const all = Object.values(data.sessions);
  if (all.every((s) => UUID.test(s.id) && s.started !== undefined)) return data;
  const sessions: Data['sessions'] = {};
  for (const s of all) {
    const id = UUID.test(s.id) ? s.id : idFrom(s.id);
    // Old ids ended with _2, _3… from the second one that day.
    const n = Number(s.id.split('_')[2]) || 1;
    sessions[id] = {
      ...s,
      id,
      started: s.started ?? Date.parse(`${s.date}T12:00:00Z`) + (n - 1) * 60_000,
    };
  }
  return { ...data, sessions };
}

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

const inOrder = (a: Session, b: Session): number =>
  a.date.localeCompare(b.date) || a.started - b.started || a.id.localeCompare(b.id);

/** Sessions newest first. */
export function sessionsNewestFirst(data: Pick<Data, 'sessions'>): Session[] {
  return Object.values(data.sessions).sort((a, b) => inOrder(b, a));
}

/**
 * The workout going on: the session last saved today, if it isn't finished. Older sessions
 * never count, so forgetting to tap Finish only matters until the next day.
 */
export function inProgress(data: Pick<Data, 'sessions'>, today: string): Session | null {
  let latest: Session | null = null;
  for (const s of Object.values(data.sessions)) {
    if (
      s.date === today &&
      sessionHasData(s) &&
      (!latest || (s.updated ?? 0) > (latest.updated ?? 0))
    )
      latest = s;
  }
  return latest && !latest.finished ? latest : null;
}

/** The sessions of a program on a date, first one first. */
export function sessionsOn(data: Pick<Data, 'sessions'>, date: string, program: string): Session[] {
  return Object.values(data.sessions)
    .filter((s) => s.date === date && s.program === program)
    .sort(inOrder);
}

/** For each session: 1 for the first of its program on its date, 2 for the second… */
export function sessionNumbers(data: Pick<Data, 'sessions'>): Map<string, number> {
  const count = new Map<string, number>();
  return new Map(
    sessionsNewestFirst(data)
      .reverse()
      .map((s) => {
        const day = `${s.date} ${s.program}`;
        const n = (count.get(day) ?? 0) + 1;
        count.set(day, n);
        return [s.id, n];
      }),
  );
}

/** Entries in the program's slot order, then any others (removed slots, extras) in logged order. */
export function orderedEntries<E extends { slot: string | null }>(
  slots: readonly { id: string }[],
  session: { entries: E[] },
): E[] {
  const order = slots.map((s) => s.id);
  const rank = (e: E) => {
    const i = e.slot == null ? -1 : order.indexOf(e.slot);
    return i < 0 ? order.length : i;
  };
  return session.entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => rank(a.e) - rank(b.e) || a.i - b.i)
    .map((x) => x.e);
}
