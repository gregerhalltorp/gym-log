// Suggest slice: ask for programs or for a change to one, see the suggestion, use it.
// Public API: two screens that share who's logged in and what's being asked.
import type { Latest } from '@features/latest';
import type { AppContext, Slice } from '@shared/context';
import { type ChangeProps, createChange } from './Change';
import { createParts } from './parts';
import { createSuggest } from './Suggest';

export type { ChangeProps } from './Change';
/** `latest`: another, for tests. */
export function create(
  ctx: AppContext,
  latest?: Latest,
): { suggest: Slice; change: Slice<ChangeProps> } {
  const parts = createParts(ctx, { latest });
  return { suggest: createSuggest(parts), change: createChange(parts) };
}
