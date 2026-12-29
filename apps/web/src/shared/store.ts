// Reading and writing the log in this device's local storage.

import { SCHEMA } from '@trana/core/data';
import { applyCatalogue, newData } from '@trana/core/catalogue';
import type { Data } from '@trana/core/types';

export const KEY = 'gymlog';

let persistAsked = false;
export let available = true;

/** Stored text as data, with the current catalogue; null if it isn't version 2 data. */
export function parse(raw: string): Data | null {
  const d = JSON.parse(raw) as Data | null;
  return d && d.schema === SCHEMA ? applyCatalogue(d) : null;
}

/** The stored data, brought up to the current catalogue. A new install starts with the exercises only. */
export function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = parse(raw);
      if (d) return d;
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
