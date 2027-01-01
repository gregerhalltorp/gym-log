// Changing an existing program: the list of changes the LLM answers with, and carrying it
// out. What the list doesn't mention stays exactly as it was. Pure; the program that comes
// in isn't changed, so undo is putting it back.

import type { Data, Exercise, Program, Slot } from '../types';
import type { GeneratedProgram, GeneratedSlot } from './request';
import { repsText, restText } from './to-programs';

/** One change. All fields are always there; the ones a kind doesn't use are '' or 0. */
export interface Change extends GeneratedSlot {
  /** replace: another exercise in a slot, or other sets, reps and rest for the same one. */
  do: 'replace' | 'add' | 'remove' | 'move';
  /** The slot it's about; '' for add. */
  slot: string;
  /** For add and move: the slot to come after; '' puts it first. */
  after: string;
}
export interface ChangeAnswer {
  changes: Change[];
  /** A new name for the program, or '' to keep it. */
  name: string;
  summary: string;
  missing: string[];
}

type Bank = Pick<Data, 'exercises'>;
/** What a slot rests when its partner in a superset is gone. */
const EVERYDAY_REST = '60–90 s';
const straightInto = (rest: string) => /^straight into/i.test(rest);

/** "8–10 per leg" → [8, 10]; "2–3 min" → [2, 3]; no number → null. */
function numbers(text: string): [number, number] | null {
  const [a, b] = (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((t) => Number(t.replace(',', '.')));
  return a === undefined ? null : [a, b ?? a];
}

/** A slot's texts as numbers: rest is the middle of its range. Text without numbers counts as 10 reps, or no rest. */
export function readSlot(s: Slot): GeneratedSlot {
  const [from, to] = numbers(s.reps) ?? [10, 10];
  const [a, b] = (!straightInto(s.rest) && numbers(s.rest)) || [0, 0];
  return {
    exercise: s.exercise,
    sets: s.sets,
    from,
    to,
    rest: ((a + b) / 2) * (/min/.test(s.rest) ? 60 : 1),
    why: '',
  };
}
export const readProgram = (p: Pick<Program, 'name' | 'slots'>): GeneratedProgram => ({
  name: p.name,
  slots: p.slots.map(readSlot),
});

/** The program with the changes made in order, and what in them couldn't be done. */
export function applyChanges(
  data: Bank,
  program: Program,
  { changes, name }: Pick<ChangeAnswer, 'changes' | 'name'>,
): { program: Program; errors: string[] } {
  const slots = program.slots.map((s) => ({ ...s }));
  const errors: string[] = [];
  const partner = new Map(program.slots.map((s, i) => [s.id, program.slots[i + 1]]));
  let last = Math.max(0, ...program.slots.map((s) => Number(s.id.replace(/\D/g, '')) || 0));
  /** New slots and what they were put after, so several added in one place keep their order. */
  const added = new Map<string, string>();
  /** Slots that were given 0 rest: the text needs to know what ends up next. */
  const paired = new Set<string>();

  const text = (s: Slot, c: Change, x: Exercise | undefined): void => {
    const now = readSlot(s);
    const same = s.exercise === c.exercise;
    if (x && !(same && now.from === c.from && now.to === c.to)) s.reps = repsText(c, x);
    if (!same || now.rest !== c.rest) {
      s.rest = restText(c.rest, undefined);
      if (c.rest) paired.delete(s.id);
      else paired.add(s.id);
    }
    if (!same) s.hint = ''; // it was about the other exercise
    s.sets = c.sets;
    s.exercise = c.exercise;
  };
  const insert = (s: Slot, after: string): void => {
    let i = after ? slots.findIndex((o) => o.id === after) + 1 : 0;
    const cameBefore = (o: Slot | undefined) => !!o && added.get(o.id) === after;
    while (cameBefore(slots[i])) i++;
    added.set(s.id, after);
    slots.splice(i, 0, s);
  };

  for (const c of changes) {
    const i = slots.findIndex((s) => s.id === c.slot);
    const here: Slot | undefined =
      c.do === 'add' ? { id: '', exercise: '', sets: 0, reps: '', rest: '', hint: '' } : slots[i];
    if (!here) {
      errors.push(`There is no slot "${c.slot}" to ${c.do}.`);
      continue;
    }
    if (
      (c.do === 'add' || c.do === 'move') &&
      c.after &&
      (c.after === c.slot || !slots.some((s) => s.id === c.after))
    ) {
      errors.push(`Can't put anything after "${c.after}".`);
      continue;
    }
    if (c.do === 'replace') text(here, c, data.exercises[c.exercise]);
    else if (c.do === 'remove') slots.splice(i, 1);
    else if (c.do === 'move') {
      slots.splice(i, 1);
      insert(here, c.after);
    } else {
      here.id = `s${++last}`;
      text(here, c, data.exercises[c.exercise]);
      insert(here, c.after);
    }
  }

  slots.forEach((s, i) => {
    const next = slots[i + 1];
    const was = partner.get(s.id);
    const nextExercise = next && data.exercises[next.exercise];
    if (paired.has(s.id)) s.rest = restText(0, nextExercise);
    // A pair from before: still together, together with something else in the same slot, or split up.
    else if (straightInto(s.rest) && was && next?.id !== was.id) s.rest = next ? EVERYDAY_REST : '';
    else if (straightInto(s.rest) && was && next && next.exercise !== was.exercise)
      s.rest = restText(0, nextExercise);
  });
  return { program: { ...program, name: name.trim() || program.name, slots }, errors };
}

/** What changed, for the person to say yes or no to: "Hack squat → Leg press, 3 × 8–10". */
export function describeChanges(
  data: Bank,
  before: Program,
  after: Program,
  { changes }: Pick<ChangeAnswer, 'changes'>,
): { text: string; why: string }[] {
  const title = (id: string) => data.exercises[id]?.name ?? id;
  const amount = (s: Slot) => `${s.sets} × ${s.reps}`;
  const old = new Map(before.slots.map((s) => [s.id, s]));
  const now = new Map(after.slots.map((s) => [s.id, s]));
  const out: { text: string; why: string }[] = [];
  const fresh = after.slots.filter((s) => !old.has(s.id));
  for (const c of changes) {
    const was = old.get(c.slot);
    const is = c.do === 'add' ? fresh.find((s) => s.exercise === c.exercise) : now.get(c.slot);
    let text = '';
    if (c.do === 'remove' && was) text = `Remove ${title(was.exercise)}`;
    else if (c.do === 'add' && is) text = `Add ${title(is.exercise)}, ${amount(is)}`;
    else if (c.do === 'move' && is) {
      const above = after.slots[after.slots.indexOf(is) - 1];
      text = `Move ${title(is.exercise)} ${above ? `to after ${title(above.exercise)}` : 'to the start'}`;
    } else if (was && is) {
      const parts = [
        ...(amount(was) !== amount(is) ? [`${amount(was)} → ${amount(is)}`] : []),
        ...(was.rest !== is.rest ? [`rest ${was.rest || 'none'} → ${is.rest || 'none'}`] : []),
      ];
      text =
        was.exercise !== is.exercise
          ? `${title(was.exercise)} → ${title(is.exercise)}, ${amount(is)}`
          : parts.length
            ? `${title(is.exercise)}: ${parts.join(', ')}`
            : '';
    }
    if (text) out.push({ text, why: c.why });
  }
  if (after.name !== before.name) out.push({ text: `New name: ${after.name}`, why: '' });
  return out;
}
