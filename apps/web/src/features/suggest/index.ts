// Suggest slice: ask for programs or for a change to one, see the suggestion, use it.
// Public API: two screens that share who's logged in and what's being asked.
import type { AppContext, Slice } from '@shared/context';
import { createChange, type ChangeProps } from './Change';
import { createParts } from './parts';
import { createSuggest } from './Suggest';

export type { ChangeProps } from './Change';
export function create(ctx: AppContext): { suggest: Slice; change: Slice<ChangeProps> } {
  const parts = createParts(ctx);
  return { suggest: createSuggest(parts), change: createChange(parts) };
}
