// Small DOM helpers shared by the slices: lookups, escaping, the notice (toast) and the app version.

export const $ = id => document.getElementById(id);

/** Escape text for use inside HTML. Values from data are always text, never markup. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Toast ---------- */

let toastT = null;
const CLOSE = '<button class="x" data-toast-close aria-label="Dismiss">×</button>';

/**
 * Show a notice at the top of the screen. `html` is trusted markup built by the caller
 * (escape any data in it). It gets a close button; `ms` hides it after that many milliseconds.
 */
export function toast(html, ms) {
  const el = $('toast');
  clearTimeout(toastT);
  el.innerHTML = html + CLOSE;
  el.hidden = false;
  if (ms) toastT = setTimeout(() => { el.hidden = true; }, ms);
  return el;
}

export function hideToast() {
  clearTimeout(toastT);
  $('toast').hidden = true;
}

/** Wire the toast's close button once. */
export function initToast() {
  $('toast').addEventListener('click', ev => { if (ev.target.closest('[data-toast-close]')) hideToast(); });
}

/* ---------- Version ---------- */

/** The app version shown on the App page ("dev" until a release stamps it). */
export function appVersion() {
  const m = ($('ver') ? $('ver').textContent : '').match(/Version (\S+)/);
  return m ? m[1] : 'dev';
}
