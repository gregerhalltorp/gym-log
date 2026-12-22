// Train's rules: which program is up next, last time, the default pick in a slot, and
// building or reopening a session. Pure functions only. See docs/data-model.md.

import { clone, sessionId, programList, sessionsNewestFirst, entryHasData } from '../../shared/data.js';
import { alternatives } from '../exercises/index.js';

/** The active program done least recently; programs never done come first, in their order. */
export function upNext(data) {
  const last = {};
  for (const s of Object.values(data.sessions)) if (!last[s.program] || s.date > last[s.program]) last[s.program] = s.date;
  const progs = programList(data);
  if (!progs.length) return null;
  let best = null;
  for (const p of progs) {
    const d = last[p.id] || '';
    if (!best || d < best.d) best = { id: p.id, d };
  }
  return best.id;
}

/** The newest session other than `excludeId` with logged sets for this exercise: { session, entry } or null. */
export function lastFor(data, exId, excludeId) {
  for (const s of sessionsNewestFirst(data)) {
    if (s.id === excludeId) continue;
    const e = s.entries.find(e => e.exercise === exId && entryHasData(e));
    if (e) return { session: s, entry: e };
  }
  return null;
}

/** Which exercise to preselect in a slot: last time's pick in this slot if it's still allowed, else the planned one. */
export function defaultPick(data, programId, slot, excludeId) {
  const allowed = new Set([slot.exercise, ...alternatives(data, slot.exercise).map(a => a.id)]);
  for (const s of sessionsNewestFirst(data)) {
    if (s.id === excludeId || s.program !== programId) continue;
    const e = s.entries.find(e => e.slot === slot.id && entryHasData(e));
    if (e) return allowed.has(e.exercise) && data.exercises[e.exercise] ? e.exercise : slot.exercise;
  }
  return slot.exercise;
}

function newEntry(data, programId, slot, excludeId) {
  const exId = defaultPick(data, programId, slot, excludeId), ex = data.exercises[exId];
  return { slot: slot.id, exercise: exId, name: ex ? ex.name : exId, sets: Array.from({ length: Math.max(1, +slot.sets || 1) }, () => ({ w: null, r: null })), note: '', skipped: false };
}

/** A new, empty session for a program on a date. */
export function newSession(data, date, programId) {
  const p = data.programs[programId], id = sessionId(date, programId);
  return { id, date, program: programId, programName: p ? p.name : programId, entries: p ? p.slots.map(sl => newEntry(data, programId, sl, id)) : [] };
}

/**
 * The session to show for a program and date: the saved one (with entries added for slots
 * that are new in the program), or a new one. Always a copy.
 */
export function openSession(data, date, programId) {
  const id = sessionId(date, programId), saved = data.sessions[id];
  if (!saved) return newSession(data, date, programId);
  const s = clone(saved), p = data.programs[programId];
  if (p) for (const sl of p.slots) if (!s.entries.some(e => e.slot === sl.id)) s.entries.push(newEntry(data, programId, sl, id));
  return s;
}

/** Switch an entry to another exercise, keeping the sets typed so far. */
export function pickExercise(data, entry, exId) {
  const ex = data.exercises[exId];
  entry.exercise = exId;
  entry.name = ex ? ex.name : exId;
  return entry;
}
