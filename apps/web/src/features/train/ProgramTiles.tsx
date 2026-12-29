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

export function ProgramTiles(props: ProgramTilesProps) {
  return (
    <div class="progs" id="progs">
      <For each={props.tiles}>
        {(t) => (
          <button
            class="prog"
            data-p={t.id}
            aria-pressed={t.id === props.selected ? 'true' : 'false'}
            onClick={() => props.onSelect(t.id)}
          >
            <b>{t.name}</b>
            {t.inProgress || t.upNext ? (
              <span class="nx">{t.inProgress ? 'In progress' : 'Up next'}</span>
            ) : (
              <span>{t.lastDate ? `Last ${dateLabel(t.lastDate)}` : 'Not done yet'}</span>
            )}
          </button>
        )}
      </For>
    </div>
  );
}
