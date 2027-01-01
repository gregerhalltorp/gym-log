// What someone should be careful with or avoid, for any kind of injury. The one rule every
// slice uses is verdict(). Pure functions only. See docs/limits.md.

import { frozen } from './data';
import { capital, nice } from './format';
import type { Data, Exercise, Joint, Limit, LimitLevel, Position } from './types';

export interface Verdict {
  level: 'ok' | LimitLevel;
  /** Why: marked as hurting, its limits, or it doesn't say enough. Missing when it's ok. */
  why?: 'hurts' | 'limits' | 'unknown';
  /** For `limits`: which ones. */
  limits?: Pick<Limit, 'on' | 'note'>[];
  /** Careful only because of moderate strain on a joint to avoid: something to try out. */
  moderate?: boolean;
}

const LABELS: Partial<Record<Position, string>> = frozen({
  'arms-back': 'arms turned or pulled back',
  jumping: 'jumping and landing',
});
export const positionLabel = (p: Position): string => LABELS[p] ?? nice(p);

/** "Hanging", "Strain on the lower back". */
export function limitLabel(on: Limit['on']): string {
  if ('joint' in on) return `Strain on the ${nice(on.joint)}`;
  return capital(positionLabel(on.position));
}

/** Identifies what a limit is on; a person has at most one limit per thing. */
export const limitKey = (on: Limit['on']): string =>
  'joint' in on ? `joint:${on.joint}` : `position:${on.position}`;

type Hit = 'ok' | 'moderate' | LimitLevel;

/** What a limit means for an exercise; null when the exercise doesn't say. */
function apply(x: Exercise, { on, level }: Limit): Hit | null {
  if ('position' in on)
    return x.positions ? (x.positions.includes(on.position) ? level : 'ok') : null;
  if (!x.joints) return null;
  const strain = x.joints[on.joint] ?? 0;
  if (strain >= 3) return level;
  // Avoiding a joint leaves out what strains it most. What strains it moderately differs from
  // person to person: it's marked, so they can try it and say how it felt.
  return strain === 2 && level === 'avoid' ? 'moderate' : 'ok';
}

/**
 * Whether an exercise suits someone with these limits. Their own verdict on it counts most,
 * then the strictest limit that applies. An exercise that doesn't say enough is "careful":
 * the app never claims something is fine without knowing.
 */
export function verdict(x: Exercise, limits: readonly Limit[] = []): Verdict {
  if (x.feels === 'hurts') return { level: 'avoid', why: 'hurts' };
  if (x.feels === 'works') return { level: 'ok' };
  const hits = limits.map((limit) => ({ limit, hit: apply(x, limit) }));
  const worst = (['avoid', 'careful', 'moderate'] as const).find((h) =>
    hits.some(({ hit }) => hit === h),
  );
  if (worst) {
    const those = hits
      .filter(({ hit }) => hit === worst)
      .map(({ limit: { on, note } }) => ({ on, note }));
    return worst === 'moderate'
      ? { level: 'careful', why: 'limits', limits: those, moderate: true }
      : { level: worst, why: 'limits', limits: those };
  }
  if (hits.some(({ hit }) => hit === null)) return { level: 'careful', why: 'unknown' };
  return { level: 'ok' };
}

/** "hanging (fine once warm), some strain on the knee"; empty when it's ok. */
export function reasonText({ why, limits = [], moderate }: Verdict): string {
  if (why === 'hurts') return 'you’ve marked it as hurting';
  if (why === 'unknown') return 'its joints or positions aren’t filled in';
  return limits
    .map(
      ({ on, note }) =>
        (moderate ? 'some ' : '') +
        limitLabel(on).toLowerCase() +
        (note.trim() ? ` (${note.trim()})` : ''),
    )
    .join(', ');
}

/** "Avoid: hanging", "Careful: hanging (fine once warm)"; empty when it's ok. */
export function verdictText(v: Verdict): string {
  return v.level === 'ok' ? '' : `${v.level === 'avoid' ? 'Avoid' : 'Careful'}: ${reasonText(v)}`;
}

/** Positions worth asking about when a joint hurts. */
export const JOINT_POSITIONS: Record<Joint, readonly Position[]> = frozen({
  shoulder: ['hanging', 'arms-overhead', 'arms-back', 'held-still'],
  elbow: ['hanging', 'arms-overhead'],
  wrist: ['wrists-bent-back', 'hanging'],
  'lower-back': ['bent-forward', 'back-rounding', 'twisting', 'jumping', 'held-still'],
  hip: ['deep-knee-bend', 'bent-forward', 'twisting', 'jumping'],
  knee: ['deep-knee-bend', 'kneeling', 'jumping'],
  ankle: ['deep-knee-bend', 'jumping'],
});

/** Set what applies to something: replaces an earlier limit on it, keeping its note. Changes `data` in place. */
export function setLimit(data: Data, on: Limit['on'], level: LimitLevel): void {
  const key = limitKey(on);
  const old = data.limits?.find((l) => limitKey(l.on) === key);
  if (old) old.level = level;
  else data.limits = [...(data.limits ?? []), { on, level, note: '' }];
}

export function removeLimit(data: Data, on: Limit['on']): void {
  data.limits = (data.limits ?? []).filter((l) => limitKey(l.on) !== limitKey(on));
}

/**
 * A position the exercises marked as hurting have in common, to ask about: at least two of
 * them have it, more than the ones marked as working, there's no limit on it yet, and it
 * hasn't been turned down. The one most of them share.
 */
export function suggestion(
  data: Pick<Data, 'exercises' | 'limits' | 'settings'>,
): { position: Position; names: string[] } | null {
  const known = new Set([
    ...(data.limits ?? []).map((l) => limitKey(l.on)),
    ...(data.settings.notLimits ?? []).map((p) => limitKey({ position: p })),
  ]);
  const hurts = new Map<Position, string[]>();
  const works = new Map<Position, number>();
  for (const x of Object.values(data.exercises))
    for (const p of x.positions ?? []) {
      if (x.feels === 'hurts') hurts.set(p, [...(hurts.get(p) ?? []), x.name]);
      if (x.feels === 'works') works.set(p, (works.get(p) ?? 0) + 1);
    }
  const found = [...hurts]
    .filter(
      ([p, names]) =>
        names.length >= 2 &&
        names.length > (works.get(p) ?? 0) &&
        !known.has(limitKey({ position: p })),
    )
    .sort((a, b) => b[1].length - a[1].length)[0];
  return found ? { position: found[0], names: found[1].sort() } : null;
}
