// The Programs editor's rules: the programs as edited on screen (a draft until Save), and
// the changes the screen can make to it. Archiving and deleting aren't part of the draft:
// they're done at once, with an undo. Sets are kept as typed text, so clearing the field
// to type a new number doesn't snap back to 1; they become numbers on Save.
// Pure functions; the ones that change the draft change it in place.

import { exerciseList, programList, uniqueId } from '@trana/core/data';
import type { Data, Program, Slot } from '@trana/core/types';

export interface SlotForm extends Omit<Slot, 'sets'> {
  sets: string;
}
export interface ProgramForm extends Omit<Program, 'slots'> {
  slots: SlotForm[];
}
export type ProgramsForm = Record<string, ProgramForm>;

export const toProgramForm = (p: Program): ProgramForm => ({
  ...p,
  slots: p.slots.map((s) => ({ ...s, sets: String(s.sets) })),
});
export function toForm(programs: Record<string, Program>): ProgramsForm {
  const out: ProgramsForm = {};
  for (const [id, p] of Object.entries(programs)) out[id] = toProgramForm(p);
  return out;
}

/** Sets: a whole number, at least 1. */
export function parseSets(text: string): number {
  return Math.max(1, parseInt(text, 10) || 1);
}

export const fromForm = (p: ProgramForm): Program => ({
  ...p,
  slots: p.slots.map((s) => ({ ...s, sets: parseSets(s.sets) })),
});

/** What's on screen: the programs as edited, and as they were saved. */
export interface Draft {
  programs: ProgramsForm;
  saved: ProgramsForm;
}

/** Are there changes to this program that aren't saved? Typing something and taking it back isn't one. */
export const isChanged = ({ programs, saved }: Draft, id: string): boolean =>
  JSON.stringify(programs[id]) !== JSON.stringify(saved[id]);

/**
 * Take in programs that were changed somewhere else: by a suggestion, an import or another
 * tab. Unsaved changes to a program are kept, but never hide what happened to the others.
 */
export function catchUp(draft: Draft, programs: Record<string, Program>): void {
  const now = toForm(programs);
  for (const id of Object.keys(draft.programs))
    if (!now[id] && draft.saved[id]) delete draft.programs[id]; // not one that's new here
  for (const [id, p] of Object.entries(now)) {
    const mine = draft.programs[id];
    if (!mine || !draft.saved[id] || !isChanged(draft, id)) draft.programs[id] = p;
    else {
      mine.archived = p.archived;
      mine.order = p.order;
    }
  }
  draft.saved = toForm(programs);
}

/** The programs in screen order, archived ones included. */
export function programTabs(form: ProgramsForm): ProgramForm[] {
  return programList({ programs: form }, { includeArchived: true });
}

/** What a program is called until it gets a name. */
export const NO_NAME = 'New program';
export const nameOf = (p: Pick<Program, 'name'>): string => p.name.trim() || NO_NAME;

/** Add an empty program without a name after the others; returns its id. */
export function addProgram(form: ProgramsForm): string {
  const id = uniqueId(NO_NAME, form);
  const order = Math.max(-1, ...Object.values(form).map((p) => p.order ?? 0)) + 1;
  form[id] = { id, name: '', order, slots: [], archived: false };
  return id;
}

/** Add a slot at the end with the first exercise in the bank and everyday defaults. */
/** Returns the new slot's id. */
export function addSlot(p: ProgramForm, firstExercise: string): string {
  let n = 1;
  while (p.slots.some((s) => s.id === `s${n}`)) n++;
  const id = `s${n}`;
  p.slots.push({
    id,
    exercise: firstExercise,
    sets: '3',
    reps: '10',
    rest: '60–90 s',
    hint: '',
  });
  return id;
}

/** Move slot `i` one step up (-1) or down (+1); does nothing at the ends. */
export function moveSlot(p: ProgramForm, i: number, step: -1 | 1): void {
  const j = i + step;
  const a = p.slots[i];
  const b = p.slots[j];
  if (!a || !b) return;
  p.slots[i] = b;
  p.slots[j] = a;
}

export function removeSlot(p: ProgramForm, i: number): void {
  if (i >= 0 && i < p.slots.length) p.slots.splice(i, 1);
}

/** Back to how the program was before the last change that was asked for. */
export function goBack(p: Program): void {
  if (!p.previous) return;
  p.name = p.previous.name;
  p.slots = p.previous.slots;
  delete p.previous;
}

/** An exercise's name for a slot, also when it has been archived or is unknown. */
export function exerciseLabel(data: Pick<Data, 'exercises'>, id: string): string {
  const x = data.exercises[id];
  return (x?.name ?? id) + (!x || x.archived ? ' (archived)' : '');
}

/** What a new slot starts with, until one is picked. */
export const firstExercise = (data: Pick<Data, 'exercises'>): string =>
  exerciseList(data)[0]?.id ?? '';
