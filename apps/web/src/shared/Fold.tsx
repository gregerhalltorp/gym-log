// A line that can be tapped to show what's under it, in a `.list`. Whoever uses it knows which
// one is open.

import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';

export function Fold(props: {
  id: string;
  label: string;
  /** It can't be undone. */
  danger?: boolean;
  open: boolean;
  onToggle: () => void;
  children: JSX.Element;
}) {
  return (
    <div class="fold">
      <button
        class={['line', { danger: !!props.danger }]}
        id={props.id}
        aria-expanded={props.open ? 'true' : 'false'}
        onClick={() => props.onToggle()}
      >
        {props.label}
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            d={props.open ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7'}
          />
        </svg>
      </button>
      <Show when={props.open}>
        <div class="under">{props.children}</div>
      </Show>
    </div>
  );
}
