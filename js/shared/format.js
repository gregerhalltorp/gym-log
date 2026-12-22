// Shared formatting: numbers, dates, units and set summaries. Pure functions only.

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const fmtNum = n => (n == null ? '' : String(n).replace('.', ','));
export const parseNum = v => { const s = String(v ?? '').trim().replace(',', '.'); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
export const unitLabel = ex => (ex && ex.measure === 'time' ? 's' : ex && ex.measure === 'distance' ? 'm' : 'reps');
export const weightLabel = ex => (ex && ex.load === 'per-hand' ? 'kg/hand' : 'kg');

/** Local date as YYYY-MM-DD. */
export const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const today = () => ymd(new Date());

/** "17 Dec", or "17 Dec 2025" outside the current year. */
export function dateLabel(s, now = new Date()) {
  const [y, m, d] = String(s).split('-').map(Number);
  return d + ' ' + MON[m - 1] + (y !== now.getFullYear() ? ' ' + y : '');
}

export const mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

/** "55 kg × 9 / 7 / 6 / 6", "24 kg/hand × 30 / 35 m", "10 / 10 / 10". */
export function summarize(entry, ex) {
  const sets = (entry.sets || []).filter(s => s.w != null || s.r != null);
  if (!sets.length) return '';
  const ws = sets.map(s => s.w), rs = sets.map(s => s.r);
  let w = '';
  if (ws.some(v => v != null)) w = (ws.every(v => v === ws[0]) ? fmtNum(ws[0]) : ws.map(v => (v == null ? '–' : fmtNum(v))).join(' / ')) + ' ' + weightLabel(ex);
  const u = ex && ex.measure === 'time' ? ' s' : ex && ex.measure === 'distance' ? ' m' : '';
  const r = rs.some(v => v != null) ? rs.map(v => (v == null ? '–' : fmtNum(v))).join(' / ') + u : '';
  return [w, r].filter(Boolean).join(' × ');
}

/** Seconds to rest, read from free text like "2–3 min" or "60–90 s"; 0 if none. */
export function restSeconds(text) {
  const m = String(text || '').match(/(\d+)/);
  if (!m) return 0;
  return /min/.test(text) ? +m[1] * 60 : +m[1];
}
