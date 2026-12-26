// What someone should be careful with or avoid, for any kind of injury. The one rule every
// slice uses is verdict(). Pure functions only. See docs/limits.md.

import { nice } from './format';
import type { Data, Exercise, Joint, Limit, LimitLevel, Position } from './types';

export interface Verdict {
  level: 'ok' | LimitLevel;
  /** Why, in words; empty when it's ok. */
  reason: string;
}

/** Strain on a joint from which a limit on it applies. */
const JOINT_FROM: Record<LimitLevel, number> = { avoid: 2, careful: 3 };

export const positionLabel = (p: Position): string => (p === 'arms-back' ? 'arms turned or pulled back' : nice(p));

/** "Hanging", "Strain on the lower back". */
export function limitLabel(on: Limit['on']): string {
  if ('joint' in on) return `Strain on the ${nice(on.joint)}`;
  const s = positionLabel(on.position);
  return s[0]!.toUpperCase() + s.slice(1);
}

/** Identifies what a limit is on; a person has at most one limit per thing. */
export const limitKey = (on: Limit['on']): string => ('joint' in on ? 'joint:' + on.joint : 'position:' + on.position);

/** Whether a limit applies to an exercise; null when the exercise doesn't say. */
function matches(x: Exercise, limit: Limit): boolean | null {
  if ('position' in limit.on) return x.positions ? x.positions.includes(limit.on.position) : null;
  return x.joints ? (x.joints[limit.on.joint] ?? 0) >= JOINT_FROM[limit.level] : null;
}

/**
 * Whether an exercise suits someone with these limits. Their own verdict on it counts most,
 * then the strictest limit that applies. An exercise that doesn't say enough is "careful":
 * the app never claims something is fine without knowing.
 */
export function verdict(x: Exercise, limits: readonly Limit[] = []): Verdict {
  if (x.feels === 'hurts') return { level: 'avoid', reason: 'you’ve marked it as hurting' };
  if (x.feels === 'works') return { level: 'ok', reason: '' };
  const hit = limits.filter(l => matches(x, l)), worst = hit.some(l => l.level === 'avoid') ? 'avoid' : 'careful';
  if (hit.length) {
    const why = hit.filter(l => l.level === worst).map(l => limitLabel(l.on).toLowerCase() + (l.note.trim() ? ` (${l.note.trim()})` : ''));
    return { level: worst, reason: why.join(', ') };
  }
  if (limits.some(l => matches(x, l) === null)) return { level: 'careful', reason: 'its joints or positions aren’t filled in' };
  return { level: 'ok', reason: '' };
}

/** "Avoid: hanging", "Careful: hanging (fine once warm)"; empty when it's ok. */
export function verdictText(v: Verdict): string {
  return v.level === 'ok' ? '' : `${v.level === 'avoid' ? 'Avoid' : 'Careful'}: ${v.reason}`;
}

/** Positions worth asking about when a joint hurts. */
export const JOINT_POSITIONS: Record<Joint, readonly Position[]> = {
  shoulder: ['hanging', 'arms-overhead', 'arms-back', 'held-still'],
  elbow: ['hanging', 'arms-overhead'],
  wrist: ['wrists-bent-back', 'hanging'],
  'lower-back': ['bent-forward', 'back-rounding', 'twisting', 'held-still'],
  hip: ['deep-knee-bend', 'bent-forward', 'twisting'],
  knee: ['deep-knee-bend', 'kneeling'],
  ankle: ['deep-knee-bend'],
};

/** Set what applies to something: replaces an earlier limit on it, keeping its note. Changes `data` in place. */
export function setLimit(data: Data, on: Limit['on'], level: LimitLevel): void {
  const key = limitKey(on), old = data.limits?.find(l => limitKey(l.on) === key);
  if (old) old.level = level;
  else data.limits = [...(data.limits ?? []), { on, level, note: '' }];
}

export function removeLimit(data: Data, on: Limit['on']): void {
  data.limits = (data.limits ?? []).filter(l => limitKey(l.on) !== limitKey(on));
}

/**
 * A position the exercises marked as hurting have in common, to ask about: at least two of
 * them have it, more than the ones marked as working, there's no limit on it yet, and it
 * hasn't been turned down. The one most of them share.
 */
export function suggestion(data: Pick<Data, 'exercises' | 'limits' | 'settings'>): { position: Position; names: string[] } | null {
  const known = new Set([...(data.limits ?? []).map(l => limitKey(l.on)), ...(data.settings.notLimits ?? []).map(p => limitKey({ position: p }))]);
  const hurts = new Map<Position, string[]>(), works = new Map<Position, number>();
  for (const x of Object.values(data.exercises)) for (const p of x.positions ?? []) {
    if (x.feels === 'hurts') hurts.set(p, [...(hurts.get(p) ?? []), x.name]);
    if (x.feels === 'works') works.set(p, (works.get(p) ?? 0) + 1);
  }
  const found = [...hurts].filter(([p, names]) => names.length >= 2 && names.length > (works.get(p) ?? 0) && !known.has(limitKey({ position: p })))
    .sort((a, b) => b[1].length - a[1].length)[0];
  return found ? { position: found[0], names: found[1].sort() } : null;
}
