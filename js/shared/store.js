// Reading and writing the log in this device's local storage, with the
// version 1 → 2 upgrade on first load.

import { SCHEMA } from './data.js';
import { upgradeV1, seedData } from './upgrade.js';

export const KEY = 'gymlog';
export const V1_KEY = 'gymlog.v1';

let persistAsked = false;
export let available = true;

/** The stored data, upgraded if needed. A new install gets the seed data. */
export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d && d.schema === SCHEMA) return d;
    }
    const old = localStorage.getItem(V1_KEY);
    if (old) {
      const v1 = JSON.parse(old);
      if (v1 && v1.program && v1.sessions) {
        const d = upgradeV1(v1);
        localStorage.setItem(KEY, JSON.stringify(d)); // the version 1 copy stays until the next export
        return d;
      }
    }
  } catch (e) {
    available = false;
  }
  return seedData();
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    if (!persistAsked && navigator.storage && navigator.storage.persist) {
      persistAsked = true;
      navigator.storage.persist().catch(() => {});
    }
    available = true;
    return true;
  } catch (e) {
    available = false;
    return false;
  }
}

/** Whether the pre-upgrade copy is still kept. */
export function hasV1Copy() {
  try { return !!localStorage.getItem(V1_KEY); } catch (e) { return false; }
}

/** Drop the pre-upgrade copy (after a backup has been exported). */
export function dropV1Copy() {
  try { localStorage.removeItem(V1_KEY); } catch (e) { /* nothing to do */ }
}
