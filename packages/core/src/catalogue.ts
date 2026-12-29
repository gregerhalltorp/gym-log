// The exercises that come with the app (catalogue.json, one per line), and how they reach
// data that's already on the device. Scores follow docs/exercise-scoring.md. To add
// exercises later: raise CATALOGUE_VERSION and give the new lines that number as "since".

import raw from './catalogue.json';
import { clone, emptyData } from './data';
import type {
  Data,
  Equipment,
  Exercise,
  Joint,
  Level,
  Load,
  Measure,
  Muscle,
  Pattern,
  Position,
  Strain,
} from './types';

export const CATALOGUE_VERSION = 2;

interface Line {
  id: string;
  name: string;
  pattern: Pattern;
  muscles: Partial<Record<Muscle, number>>;
  measure: Measure;
  weighted: boolean;
  load: Load;
  joints: Partial<Record<Joint, Strain>>;
  positions: Position[];
  equipment: Equipment[];
  unilateral: boolean;
  level: Level;
  /** The catalogue version it came with; none for the exercises from before there was a catalogue. */
  since?: number;
}
const LINES = raw as unknown as Line[]; // checked by catalogue.test.ts

const toExercise = (l: Line): Exercise => ({
  id: l.id,
  name: l.name,
  measure: l.measure,
  weighted: l.weighted,
  load: l.load,
  pattern: l.pattern,
  muscles: (Object.entries(l.muscles) as [Muscle, number][]).map(([muscle, activation]) => ({
    muscle,
    activation,
  })),
  joints: l.joints,
  positions: l.positions,
  equipment: l.equipment,
  unilateral: l.unilateral,
  level: l.level,
  notes: '',
  archived: false,
});

/** Every exercise that comes with the app; a fresh copy each time. */
export const catalogue = (): Exercise[] => LINES.map((l) => clone(toExercise(l)));

/** The exercises that had come with the app at a catalogue version. */
export const catalogueOf = (version: number): Exercise[] =>
  LINES.filter((l) => (l.since ?? 0) <= version).map((l) => clone(toExercise(l)));

/** Starting data for a new install: these exercises, and no programs. */
export function newData(): Data {
  const data = emptyData();
  for (const e of catalogue()) data.exercises[e.id] = e;
  data.catalogue = CATALOGUE_VERSION;
  return data;
}

const FIELDS = ['joints', 'positions', 'equipment', 'unilateral', 'level'] as const;

/**
 * Fill in the newer fields where an exercise doesn't have them. One without both pattern and
 * muscles is only a name from old history: it gets those too, and is no longer archived.
 * Nothing else is touched. Changes `exercises` in place.
 */
export function fillFields(exercises: Record<string, Exercise>): void {
  for (const c of catalogue()) {
    const mine = exercises[c.id];
    if (!mine) continue;
    if (!mine.pattern && !mine.muscles.length)
      Object.assign(mine, { pattern: c.pattern, muscles: c.muscles, archived: false });
    for (const f of FIELDS) if (mine[f] === undefined) Object.assign(mine, { [f]: c[f] });
  }
}

/**
 * Bring data up to the current catalogue: add exercises that are new since the version it
 * has, and fill in new fields. Exercises already there keep everything they have, and
 * deleted ones stay deleted. Returns new data, or the same object if it's up to date.
 */
export function applyCatalogue(data: Data): Data {
  const has = data.catalogue ?? 0;
  if (has >= CATALOGUE_VERSION) return data;
  const out = clone(data);
  const all = catalogue();
  LINES.forEach((l, i) => {
    if ((l.since ?? 0) > has && !out.exercises[l.id]) out.exercises[l.id] = all[i]!;
  });
  fillFields(out.exercises);
  out.catalogue = CATALOGUE_VERSION;
  return out;
}
