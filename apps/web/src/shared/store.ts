// Reading and writing the log in this device's local storage.

import { applyCatalogue, newData } from '@trana/core/catalogue';
import { renewSessions, SCHEMA } from '@trana/core/data';
import type { Data } from '@trana/core/types';

export const KEY = 'gymlog';

let persistAsked = false;
/** What this tab last read or wrote. */
let seen: string | null = null;
export let available = true;

/** Stored text as data, with the current catalogue; null if it isn't version 2 data. */
export function parse(raw: string): Data | null {
  const d = JSON.parse(raw) as Data | null;
  return d && d.schema === SCHEMA ? applyCatalogue(renewSessions(d)) : null;
}

/** The stored data, brought up to the current catalogue. A new install starts with the exercises only. */
export function load(): Data {
  try {
    const raw = localStorage.getItem(KEY);
    seen = raw;
    if (raw) {
      const d = parse(raw);
      if (d) return d;
    }
  } catch {
    available = false;
  }
  return newData();
}

/** What another tab has saved since this one last read or wrote; null if nothing. */
export function fromOtherTab(): Data | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw || raw === seen) return null;
    seen = raw;
    return parse(raw);
  } catch {
    return null;
  }
}

/** Write the data; false if this browser won't store it. */
export function save(data: Data): boolean {
  try {
    const raw = JSON.stringify(data);
    localStorage.setItem(KEY, raw);
    seen = raw;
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
