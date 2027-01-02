// The Programs editor's rules: the programs as edited on screen, a draft until Save, and the
// changes the screen can make to it. What a program may be, its id and what can be done with it
// is up to the server (apps/server/src/programs/programs.ts).
// Pure functions; the ones that change the draft change it in place.

import type { Api } from '@features/account';
import type { Get } from '@features/latest';
import type { Programs } from '@trana/api';
import type { Data, Slot } from '@trana/core/types';

/** Where the answer is kept, and the question. */
export const PROGRAMS = 'programs';
export const getPrograms: Get<Programs> = (api, headers) => api.GET('/v1/programs', { headers });

export type OwnProgram = Programs['programs'][number];

/** What's on screen: the programs as edited, and as they were saved. */
export interface Draft {
  programs: Record<string, OwnProgram>;
  saved: Record<string, OwnProgram>;
}

/** New here, until the server has given it an id. */
const NEW = 'new ';
export const isNew = (id: string): boolean => id.startsWith(NEW);
const newId = (taken: (id: string) => boolean): string => {
  let n = 1;
  while (taken(NEW + n)) n++;
  return NEW + n;
};

/** Are there changes to this program that aren't saved? Changing something and back isn't one. */
export function isChanged({ programs, saved }: Draft, id: string): boolean {
  const [a, b] = [programs[id], saved[id]];
  return !!a && (!b || a.name !== b.name || JSON.stringify(a.slots) !== JSON.stringify(b.slots));
}

/** Take in what the server has. Unsaved changes are kept, but never hide the rest. */
export function takeIn(draft: Draft, { programs }: Programs): void {
  const now = structuredClone(programs);
  const ids = new Set(now.map((p) => p.id));
  for (const id of Object.keys(draft.programs))
    if (!ids.has(id) && !isNew(id)) delete draft.programs[id];
  for (const p of now) {
    const mine = draft.programs[p.id];
    draft.programs[p.id] =
      mine && isChanged(draft, p.id) ? { ...p, name: mine.name, slots: mine.slots } : p;
  }
  draft.saved = Object.fromEntries(structuredClone(programs).map((p) => [p.id, p]));
}

/** The programs in screen order, archived ones included. */
export const inOrder = (programs: Draft['programs']): OwnProgram[] =>
  Object.values(programs).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));

/** What a program is called until it gets a name. */
export const NO_NAME = 'New program';
export const nameOf = (p: Pick<OwnProgram, 'name'>): string => p.name.trim() || NO_NAME;

/** Add an empty program without a name after the others; returns its id. */
export function addProgram(programs: Draft['programs']): string {
  const id = newId((x) => x in programs);
  const order = Math.max(-1, ...Object.values(programs).map((p) => p.order)) + 1;
  programs[id] = {
    id,
    name: '',
    order,
    slots: [],
    archived: false,
    version: 1,
    logged: false,
    previous: null,
  };
  return id;
}

/** Add a slot at the end with everyday sets, reps and rest; returns its id. */
export function addSlot(p: OwnProgram, exercise: string): string {
  const id = newId((x) => p.slots.some((s) => s.id === x));
  p.slots.push({ id, exercise, sets: 3, reps: '10', rest: '60–90 s', hint: '' });
  return id;
}

/** Move slot `i` one step up (-1) or down (+1); does nothing at the ends. */
export function moveSlot(p: OwnProgram, i: number, step: -1 | 1): void {
  const j = i + step;
  const a = p.slots[i];
  const b = p.slots[j];
  if (!a || !b) return;
  p.slots[i] = b;
  p.slots[j] = a;
}

export function removeSlot(p: OwnProgram, i: number): void {
  if (i >= 0 && i < p.slots.length) p.slots.splice(i, 1);
}

/** An exercise's name, also when it's archived or gone. */
export function exerciseLabel(data: Pick<Data, 'exercises'>, id: string): string {
  const x = data.exercises[id];
  return (x?.name ?? id) + (!x || x.archived ? ' (archived)' : '');
}

/* ---------- Saving ---------- */

/** New slots get their ids from the server. */
const slotsToSave = (slots: readonly Slot[]) =>
  slots.map((s) => ({ ...s, id: isNew(s.id) ? null : s.id }));

/** Save one program, new or not. The answer has its id. */
export const saving = (p: OwnProgram) => (api: Api) => {
  const edited = { name: p.name, slots: slotsToSave(p.slots) };
  return isNew(p.id)
    ? api.POST('/v1/programs', { body: { programs: [edited], archiveOthers: false } })
    : api.PUT('/v1/programs/{program}', {
        params: { path: { program: p.id } },
        body: { ...edited, version: p.version },
      });
};
/** Undo for a program that was deleted. It gets another id, which doesn't matter: it was never done. */
export const puttingBack = (p: OwnProgram) => (api: Api) =>
  api.POST('/v1/programs', {
    body: {
      programs: [{ name: p.name, slots: slotsToSave(p.slots), order: p.order }],
      archiveOthers: false,
    },
  });
export const archiving = (program: string, archived: boolean) => (api: Api) =>
  api.PUT('/v1/programs/{program}/archived', {
    params: { path: { program } },
    body: { archived },
  });
export const deleting = (program: string) => (api: Api) =>
  api.DELETE('/v1/programs/{program}', { params: { path: { program } } });
/** Done with the last change that was asked for: `back` to how it was, or keep it. */
export const settling = (program: string, back: boolean) => (api: Api) =>
  api.DELETE('/v1/programs/{program}/previous', {
    params: { path: { program }, query: { back: back ? 'true' : 'false' } },
  });
