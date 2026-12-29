// The notice (toast) at the top of the screen: one at a time, with a close button.
// Content is JSX, so buttons in it have their own click handlers.

import type { JSX } from '@solidjs/web';
import { createSignal, Show } from 'solid-js';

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

/** The notice itself; the App root renders it once. */
export function Toast() {
  return (
    <Show when={content()}>
      <div id="toast" role="status">
        {content()}
        <button class="x" aria-label="Dismiss" onClick={hideToast}>
          ×
        </button>
      </div>
    </Show>
  );
}
