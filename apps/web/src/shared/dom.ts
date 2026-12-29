// Small DOM helpers shared by the slices: lookups and the app version. The notice is in toast.tsx.

/** The element with this id. Throws if it's missing, so a typo in an id fails loudly. */
export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} is missing from index.html`);
  return el as T;
}

/* ---------- Version ---------- */

/** The app version, set by the release build ("dev" otherwise). */
export const appVersion = (): string => __APP_VERSION__;
