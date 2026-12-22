// Alternatives and progression: exercises with the same movement pattern and a similar
// enough muscle profile. Pure functions only. See docs/data-model.md.

export const SIMILARITY_THRESHOLD = 0.85;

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
