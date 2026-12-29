// Shared formatting: numbers, dates, units and set summaries. Pure functions only.

import type { Exercise, LoggedSet } from './types';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 12.5 → "12,5"; null → "". */
export const fmtNum = (n: number | null | undefined): string =>
  n == null ? '' : String(n).replace('.', ',');

/** "12,5" or "12.5" → 12.5; empty or not a number → null. */
export function parseNum(v: unknown): number | null {
  const s = String(v ?? '')
    .trim()
    .replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

type Units = Pick<Exercise, 'measure' | 'load'> | undefined;

export const unitLabel = (ex: Units): string =>
  ex?.measure === 'time' ? 's' : ex?.measure === 'distance' ? 'm' : 'reps';
export const weightLabel = (ex: Units): string => (ex?.load === 'per-hand' ? 'kg/hand' : 'kg');

/** Local date as YYYY-MM-DD. */
export const ymd = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = (): string => ymd(new Date());

/** "17 Dec", or "17 Dec 2025" outside the current year. */
export function dateLabel(s: string, now: Date = new Date()): string {
  const [y = 0, m = 1, d = 1] = String(s).split('-').map(Number);
  return `${d} ${MON[m - 1]}${y !== now.getFullYear() ? ` ${y}` : ''}`;
}

/** 125 → "2:05". */
export const mmss = (s: number): string =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/**
 * The sets worth showing: those with something logged. Sets at the end with only a weight are
 * left out once any set has reps: their weight was filled in, but they weren't done.
 */
export function doneSets(sets: LoggedSet[]): LoggedSet[] {
  const out = sets.filter((s) => s.w != null || s.r != null);
  if (out.some((s) => s.r != null)) while (out[out.length - 1]!.r == null) out.pop();
  return out;
}

/** "55 kg × 9 / 7 / 6 / 6", "24 kg/hand × 30 / 35 m", "10 / 10 / 10". */
export function summarize(entry: { sets?: LoggedSet[] }, ex: Units): string {
  const sets = doneSets(entry.sets || []);
  if (!sets.length) return '';
  const ws = sets.map((s) => s.w);
  const rs = sets.map((s) => s.r);
  let w = '';
  if (ws.some((v) => v != null))
    w = `${ws.every((v) => v === ws[0]) ? fmtNum(ws[0]) : ws.map((v) => (v == null ? '–' : fmtNum(v))).join(' / ')} ${weightLabel(ex)}`;
  const u = ex?.measure === 'time' ? ' s' : ex?.measure === 'distance' ? ' m' : '';
  const r = rs.some((v) => v != null)
    ? rs.map((v) => (v == null ? '–' : fmtNum(v))).join(' / ') + u
    : '';
  return [w, r].filter(Boolean).join(' × ');
}

/** Seconds to rest, read from free text like "2–3 min" or "60–90 s"; 0 if none. */
export function restSeconds(text: string | undefined): number {
  const m = String(text || '').match(/(\d+)/);
  if (!m) return 0;
  return /min/.test(String(text)) ? +m[1]! * 60 : +m[1]!;
}

/** "upper-back" → "upper back". */
export const nice = (s: string): string => s.replace(/-/g, ' ');
