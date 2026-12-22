// The notice (toast) at the top of the screen: one at a time, with a close button.
// Content is JSX, so buttons in it have their own click handlers.

import { createSignal, Show } from 'solid-js';
import { render, type JSX } from '@solidjs/web';

const [content, setContent] = createSignal<JSX.Element | null>(null);
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Show a notice, replacing any other. Text is shown as is (never as markup).
 * `ms` hides it after that many milliseconds.
 */
export function toast(message: JSX.Element, ms?: number): void {
  clearTimeout(timer);
  setContent(() => (typeof message === 'string' ? <span>{message}</span> : message));
  if (ms) timer = setTimeout(hideToast, ms);
}

export function hideToast(): void {
  clearTimeout(timer);
  setContent(null);
}

/** Draw the notice into `root` (once, from the shell). */
export function mountToast(root: HTMLElement): void {
  render(() => (
    <Show when={content()}>
      <div id="toast" role="status">
        {content()}
        <button class="x" aria-label="Dismiss" onClick={hideToast}>×</button>
      </div>
    </Show>
  ), root);
}
