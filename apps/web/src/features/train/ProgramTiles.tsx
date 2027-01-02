// The program tiles at the top of Train: name, and "In progress", "Up next" or when it was last done.

import { dateLabel } from '@trana/core/format';
import { For } from 'solid-js';

export interface Tile {
  id: string;
  name: string;
  inProgress: boolean;
  upNext: boolean;
  lastDate: string | null;
}

export interface ProgramTilesProps {
  tiles: Tile[];
  selected: string | null;
  onSelect: (programId: string) => void;
}

export const when = (t: Tile): string =>
  t.inProgress
    ? 'In progress'
    : t.upNext
      ? 'Up next'
      : t.lastDate
        ? `Last ${dateLabel(t.lastDate)}`
        : 'Not done yet';

export function ProgramTiles(props: ProgramTilesProps) {
  return (
    <div class="progs" id="progs">
      {/* By id: the list is new after every save, but the buttons shouldn't be. */}
      <For each={props.tiles} keyed={(t) => t.id}>
        {(t) => (
          <button
            class="prog"
            data-p={t().id}
            aria-pressed={t().id === props.selected ? 'true' : 'false'}
            onClick={() => props.onSelect(t().id)}
          >
            <b>{t().name}</b>
            <span class={{ nx: t().inProgress || t().upNext }}>{when(t())}</span>
          </button>
        )}
      </For>
    </div>
  );
}
