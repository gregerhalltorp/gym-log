// The app's data as one Solid store: screens read it and update by themselves when it
// changes. All writes go through update() or replace(), which also save it.
// See docs/architecture.md, "The data store".

import { clone } from '@trana/core/data';
import type { Data } from '@trana/core/types';
import { createStore, flush, snapshot } from 'solid-js';

export interface AppData {
  /** The current data. Read-only: reading it in a component or memo tracks the parts read. */
  readonly data: Data;
  /** Change the data and save it; false if it couldn't be saved on this device. */
  update(change: (d: Data) => void): boolean;
  /** Replace all of it (an import, or another tab saved). Saves unless `persist` is false. */
  replace(next: Data, opts?: { persist?: boolean }): boolean;
}

/** `save` writes the data to the device (store.save in the app; a fake in tests). */
export function createAppData(initial: Data, save: (d: Data) => boolean): AppData {
  const [data, setData] = createStore<Data>(clone(initial));
  const saveNow = () => save(snapshot(data) as Data);
  return {
    data,
    update(change) {
      setData((d) => {
        change(d);
      });
      flush(); // apply now, so what's saved (and read next) includes the change
      return saveNow();
    },
    replace(next, { persist = true } = {}) {
      const copy = clone(next); // never share objects with the caller
      setData(() => copy); // top-level keys replaced
      flush();
      return persist ? saveNow() : true;
    },
  };
}
