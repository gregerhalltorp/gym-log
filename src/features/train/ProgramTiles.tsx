// The program tiles at the top of Train: name, and "In progress", "Up next" or when it was last done.

import { For } from 'solid-js';
import { dateLabel } from '@shared/format';

export interface Tile { id: string; name: string; inProgress: boolean; upNext: boolean; lastDate: string | null }

export interface ProgramTilesProps {
  tiles: Tile[];
  selected: string | null;
  onSelect: (programId: string) => void;
}

export function ProgramTiles(props: ProgramTilesProps) {
  return (
    <div class="progs" id="progs">
      <For each={props.tiles} fallback={<p class="empty">No programs yet. Add one under Program.</p>}>
        {t => (
          <button class="prog" data-p={t.id} aria-pressed={t.id === props.selected ? "true" : "false"} onClick={() => props.onSelect(t.id)}>
            <b>{t.name}</b>
            {t.inProgress || t.upNext
              ? <span class="nx">{t.inProgress ? 'In progress' : 'Up next'}</span>
              : <span>{t.lastDate ? `Last ${dateLabel(t.lastDate)}` : 'Not done yet'}</span>}
          </button>
        )}
      </For>
    </div>
  );
}
