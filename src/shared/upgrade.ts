// Upgrading version 1 data to version 2, and the starting data for a new install.
// Pure functions only. See docs/data-model.md, "Upgrading version 1 data".

import { V1_NAMES, V1_DEFAULT_PROGRAM } from './seed';
import { catalogue, CATALOGUE_VERSION } from './catalogue';
import { clone, emptyData, uniqueId, sessionId } from './data';
import type { Data, Entry, Measure, Slot, V1Data, V1Exercise } from './types';

const V1_DAY_ORDER = ['A', 'B', 'C'];
const v1Measure = (u: V1Exercise['unit']): Measure => (u === 's' ? 'time' : u === 'm' ? 'distance' : 'reps');

/** Starting data for a new install: the exercises that come with the app and the original program. */
export function seedData(): Data {
  return upgradeV1({ program: clone(V1_DEFAULT_PROGRAM), sessions: {} });
}

interface Mapping { slot: string; log: string }

/**
 * Upgrade version 1 data ({ program: { days }, sessions, lastBackup? }) to version 2.
 * Exercises are matched by name (see V1_NAMES); anything unknown becomes a new exercise
 * with no pattern or muscles yet. Past entries whose exercise isn't in any program are archived.
 */
export function upgradeV1(v1: V1Data): Data {
  const data = emptyData();
  for (const e of catalogue()) data.exercises[e.id] = e;
  data.catalogue = CATALOGUE_VERSION;
  const days = v1.program?.days ?? {};

  const findOrCreate = (name: string, from: V1Exercise | undefined, archived: boolean): Mapping => {
    const key = String(name).trim().toLowerCase();
    const known = V1_NAMES[key];
    if (known) return known;
    const byName = Object.values(data.exercises).find(e => e.name.toLowerCase() === key);
    if (byName) return { slot: byName.id, log: byName.id };
    const id = uniqueId(name, data.exercises);
    data.exercises[id] = {
      id, name: String(name).trim(), measure: v1Measure(from?.unit), weighted: from ? from.weighted !== false : true,
      load: /per hand/i.test(name) ? 'per-hand' : 'total', pattern: null, muscles: [], notes: '', archived,
    };
    return { slot: id, log: id };
  };

  // Programs: one per day, slots s1, s2… in order.
  const slotMap: Record<string, { program: string; slot: string; v1: V1Exercise }> = {}; // `${day}:${v1 id}`
  const dayKeys = [...V1_DAY_ORDER.filter(k => days[k]), ...Object.keys(days).filter(k => !V1_DAY_ORDER.includes(k))];
  const programOf: Record<string, string> = {};
  dayKeys.forEach((k, order) => {
    const day = days[k]!;
    const name = day.name || `Day ${k}`;
    const pid = uniqueId(name, data.programs);
    programOf[k] = pid;
    const slots: Slot[] = (day.exercises || []).map((x, i) => {
      const exId = findOrCreate(x.name, x, false).slot;
      const found = data.exercises[exId];
      if (found) found.archived = false;
      const slot: Slot = { id: `s${i + 1}`, exercise: exId, sets: +x.sets || 3, reps: String(x.reps ?? ''), rest: String(x.rest ?? ''), hint: '' };
      slotMap[`${k}:${x.id}`] = { program: pid, slot: slot.id, v1: x };
      return slot;
    });
    data.programs[pid] = { id: pid, name, order, slots, archived: false };
  });

  // Sessions. Programs were done first, so a name that's still unknown here is only in
  // history: its new exercise is archived.
  for (const old of Object.values(v1.sessions || {})) {
    if (!old || !old.date || !old.day) continue;
    const pid = programOf[old.day];
    if (!pid) continue;
    const order = (days[old.day]?.exercises || []).map(x => x.id);
    const keys = Object.keys(old.entries || {}).sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib);
    });
    const entries: Entry[] = [];
    for (const k of keys) {
      const e = old.entries?.[k] || {};
      const map = slotMap[`${old.day}:${k}`];
      const name = e.name || map?.v1.name || k;
      const exId = findOrCreate(name, map?.v1, true).log;
      const sets = (e.sets || []).map(s => ({ w: s.w ?? null, r: s.r ?? null }));
      const hasSets = sets.some(s => s.w != null || s.r != null);
      const skipped = !hasSets && /^\s*skipped\s*$/i.test(e.note || '');
      entries.push({ slot: map ? map.slot : null, exercise: exId, name, sets, note: skipped ? '' : (e.note || ''), skipped });
    }
    const id = sessionId(old.date, pid);
    const when = old.updated || Date.parse(old.date + 'T12:00:00');
    data.sessions[id] = { id, date: old.date, program: pid, programName: data.programs[pid]!.name, entries, finished: when, updated: when };
  }
  if (v1.lastBackup) data.settings.lastBackup = v1.lastBackup;
  return data;
}
