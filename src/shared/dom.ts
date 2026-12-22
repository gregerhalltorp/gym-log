// Small DOM helpers shared by the slices: lookups, escaping, the notice (toast) and the app version.

/** The element with this id. Throws if it's missing, so a typo in an id fails loudly. */
export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} is missing from index.html`);
  return el as T;
}

/** The element with this id, or null. */
export const maybe = <T extends HTMLElement = HTMLElement>(id: string): T | null => document.getElementById(id) as T | null;

/** Escape text for use inside HTML. Values from data are always text, never markup. */
export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/* ---------- Toast ---------- */

let toastT: ReturnType<typeof setTimeout> | undefined;
const CLOSE = '<button class="x" data-toast-close aria-label="Dismiss">×</button>';

/**
 * Show a notice at the top of the screen. `html` is trusted markup built by the caller
 * (escape any data in it). It gets a close button; `ms` hides it after that many milliseconds.
 */
export function toast(html: string, ms?: number): HTMLElement {
  const el = $('toast');
  clearTimeout(toastT);
  el.innerHTML = html + CLOSE;
  el.hidden = false;
  if (ms) toastT = setTimeout(() => { el.hidden = true; }, ms);
  return el;
}

export function hideToast(): void {
  clearTimeout(toastT);
  $('toast').hidden = true;
}

/** Wire the toast's close button once. */
export function initToast(): void {
  $('toast').addEventListener('click', ev => {
    if ((ev.target as Element).closest('[data-toast-close]')) hideToast();
  });
}

/* ---------- Version ---------- */

/** The app version, set by the release build ("dev" otherwise). */
export const appVersion = (): string => __APP_VERSION__;
