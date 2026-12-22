// The Programs editor's rules: the programs as edited on screen (a draft until Save), and
// the changes the screen can make to it. Sets are kept as typed text, so clearing the field
// to type a new number doesn't snap back to 1; they become numbers on Save.
// Pure functions; the ones that change the draft change it in place.

import { exerciseList, programList, uniqueId } from '@shared/data';
import type { Data, Program, Slot } from '@shared/types';

export interface SlotForm extends Omit<Slot, 'sets'> { sets: string }
export interface ProgramForm extends Omit<Program, 'slots'> { slots: SlotForm[] }
export type ProgramsForm = Record<string, ProgramForm>;

export function toForm(programs: Record<string, Program>): ProgramsForm {
  const out: ProgramsForm = {};
  for (const [id, p] of Object.entries(programs)) out[id] = { ...p, slots: p.slots.map(s => ({ ...s, sets: String(s.sets) })) };
  return out;
}

/** Sets: a whole number, at least 1. */
export function parseSets(text: string): number {
  return Math.max(1, parseInt(text, 10) || 1);
}

export function fromForm(form: ProgramsForm): Record<string, Program> {
  const out: Record<string, Program> = {};
  for (const [id, p] of Object.entries(form)) out[id] = { ...p, slots: p.slots.map(s => ({ ...s, sets: parseSets(s.sets) })) };
  return out;
}

/** The programs in screen order, archived ones included. */
export function programTabs(form: ProgramsForm): ProgramForm[] {
  return programList({ programs: form }, { includeArchived: true });
}

/** Add an empty program after the others; returns its id. */
export function addProgram(form: ProgramsForm): string {
  const id = uniqueId('New program', form);
  const order = Math.max(-1, ...Object.values(form).map(p => p.order ?? 0)) + 1;
  form[id] = { id, name: 'New program', order, slots: [], archived: false };
  return id;
}

/** Add a slot at the end with the first exercise in the bank and everyday defaults. */
export function addSlot(p: ProgramForm, firstExercise: string): void {
  let n = 1;
  while (p.slots.some(s => s.id === 's' + n)) n++;
  p.slots.push({ id: 's' + n, exercise: firstExercise, sets: '3', reps: '10', rest: '60–90 s', hint: '' });
}

/** Move slot `i` one step up (-1) or down (+1); does nothing at the ends. */
export function moveSlot(p: ProgramForm, i: number, step: -1 | 1): void {
  const j = i + step, a = p.slots[i], b = p.slots[j];
  if (!a || !b) return;
  p.slots[i] = b;
  p.slots[j] = a;
}

export function removeSlot(p: ProgramForm, i: number): void {
  if (i >= 0 && i < p.slots.length) p.slots.splice(i, 1);
}

/**
 * A program with logged sessions is archived (its history stays readable); one without is
 * deleted. Returns 'archived' or 'deleted'.
 */
export function archiveOrDelete(form: ProgramsForm, id: string, hasSessions: boolean): 'archived' | 'deleted' {
  const p = form[id];
  if (p && hasSessions) { p.archived = true; return 'archived'; }
  delete form[id];
  return 'deleted';
}

export interface Choice { id: string; label: string }

/**
 * Exercises a slot can use: the active bank, plus the slot's current exercise if it has
 * since been archived (or is unknown), so a select never silently shows another one.
 */
export function exerciseChoices(data: Pick<Data, 'exercises'>, current: string): Choice[] {
  const active = exerciseList(data);
  const list = active.some(x => x.id === current) ? active : [...active, data.exercises[current] ?? { id: current, name: current, archived: true }];
  return list.map(x => ({ id: x.id, label: x.name + (x.archived ? ' (archived)' : '') }));
}
