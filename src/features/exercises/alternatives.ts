// Alternatives and progression: exercises with the same movement pattern and a similar
// enough muscle profile. Pure functions only. See docs/data-model.md.

import { verdict } from '@shared/limits';
import type { Data, Exercise, Muscle } from '@shared/types';

export const SIMILARITY_THRESHOLD = 0.85;

export type Direction = 'softer' | 'harder' | 'similar';
export interface Alternative { id: string; similarity: number; direction: Direction }

type Profile = Partial<Record<Muscle, number>>;
type HasMuscles = Pick<Exercise, 'muscles'>;

const profile = (ex: HasMuscles): Profile => {
  const m: Profile = {};
  for (const { muscle, activation } of ex.muscles || []) m[muscle] = (m[muscle] || 0) + (+activation || 0);
  return m;
};

/** Cosine similarity of two exercises' activation profiles, 0–1. */
export function similarity(a: HasMuscles, b: HasMuscles): number {
  const pa = profile(a), pb = profile(b);
  let dot = 0, na = 0, nb = 0;
  for (const [k, v] of Object.entries(pa) as [Muscle, number][]) { na += v ** 2; dot += v * (pb[k] || 0); }
  for (const v of Object.values(pb)) nb += (v as number) ** 2;
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** Muscles an exercise works at 4 or 5; if none, the ones it works hardest. */
export function mainMuscles(ex: HasMuscles): Muscle[] {
  const entries = Object.entries(profile(ex)) as [Muscle, number][];
  if (!entries.length) return [];
  const strong = entries.filter(([, v]) => v >= 4).map(([k]) => k);
  if (strong.length) return strong;
  const top = Math.max(...entries.map(([, v]) => v));
  return entries.filter(([, v]) => v === top).map(([k]) => k);
}

const intensityOn = (ex: HasMuscles, muscles: Muscle[]): number => {
  const p = profile(ex);
  return muscles.reduce((s, m) => s + (p[m] || 0), 0);
};

/**
 * Alternatives to an exercise: same movement pattern and a similar enough muscle profile,
 * each marked softer, harder or similar relative to `exId`, most similar first.
 * Archived exercises, and ones to avoid (marked as hurting, or by the person's limits), are left out.
 */
export function alternatives(data: Pick<Data, 'exercises' | 'limits'>, exId: string, threshold = SIMILARITY_THRESHOLD): Alternative[] {
  const base = data.exercises[exId];
  if (!base || !base.pattern) return [];
  const main = mainMuscles(base), baseLoad = intensityOn(base, main);
  const out: Alternative[] = [];
  for (const ex of Object.values(data.exercises)) {
    if (ex.id === exId || ex.archived || ex.pattern !== base.pattern || verdict(ex, data.limits).level === 'avoid') continue;
    const sim = similarity(base, ex);
    if (sim < threshold) continue;
    const load = intensityOn(ex, main);
    out.push({ id: ex.id, similarity: Math.round(sim * 100) / 100, direction: load < baseLoad ? 'softer' : load > baseLoad ? 'harder' : 'similar' });
  }
  return out.sort((a, b) => b.similarity - a.similarity || a.id.localeCompare(b.id));
}
