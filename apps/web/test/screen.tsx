// Shows a slice's screen in component tests the way the router does: render View, and on
// hide() call leave() and remove it. Route params come from `props`, which may read signals.

import type { Slice } from '@shared/context';
import { render } from '@solidjs/web';
import { flush } from 'solid-js';

export interface Screen {
  show(): void;
  hide(): void;
}

export function screen<P extends Record<string, unknown>>(
  slice: Slice<P>,
  props: () => P = () => ({}) as P,
): Screen {
  let dispose: (() => void) | null = null;
  const api: Screen = {
    show() {
      api.hide();
      const root = document.createElement('div');
      root.id = 'screen';
      document.body.appendChild(root);
      dispose = render(() => <slice.View {...props()} />, root);
      flush();
    },
    hide() {
      if (!dispose) return;
      slice.leave?.();
      dispose();
      dispose = null;
      document.getElementById('screen')?.remove();
      flush();
    },
  };
  return api;
}
