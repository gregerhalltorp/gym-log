// Reading and writing the log in this device's local storage, with the
// version 1 → 2 upgrade on first load.

import { SCHEMA } from './data';
import { upgradeV1, newData } from './upgrade';
import { applyCatalogue } from './catalogue';
import type { Data, V1Data } from './types';

export const KEY = 'gymlog';
export const V1_KEY = 'gymlog.v1';

let persistAsked = false;
export let available = true;

/** Stored text as data, with the current catalogue; null if it isn't version 2 data. */
export function parse(raw: string): Data | null {
  const d = JSON.parse(raw) as Data | null;
  return d && d.schema === SCHEMA ? applyCatalogue(d) : null;
}

/** The stored data, upgraded if needed. A new install starts with the exercises only. */
export function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = parse(raw);
      if (d) return d;
    }
    const old = localStorage.getItem(V1_KEY);
    if (old) {
      const v1 = JSON.parse(old) as V1Data | null;
      if (v1 && v1.program && v1.sessions) {
        const d = upgradeV1(v1);
        localStorage.setItem(KEY, JSON.stringify(d)); // the version 1 copy stays until the next export
        return d;
      }
    }
  } catch {
    available = false;
  }
  return newData();
}

/** Write the data; false if this browser won't store it. */
export function save(data: Data): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    if (!persistAsked && navigator.storage?.persist) {
      persistAsked = true;
      navigator.storage.persist().catch(() => {});
    }
    available = true;
    return true;
  } catch {
    available = false;
    return false;
  }
}

/** Whether the pre-upgrade copy is still kept. */
export function hasV1Copy(): boolean {
  try { return !!localStorage.getItem(V1_KEY); } catch { return false; }
}

/** Drop the pre-upgrade copy (after a backup has been exported). */
export function dropV1Copy(): void {
  try { localStorage.removeItem(V1_KEY); } catch { /* nothing to do */ }
}
