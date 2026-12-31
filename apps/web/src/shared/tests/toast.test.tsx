// The shared notice, in happy-dom (see test/solid-setup.ts).

import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { render } from '@solidjs/web';
import { flush } from 'solid-js';
import { hideToast, Toast, toast } from '../toast';

let dispose: () => void;
beforeEach(() => {
  const root = document.body.appendChild(document.createElement('div'));
  const stop = render(() => <Toast />, root);
  dispose = () => {
    stop();
    root.remove();
  };
});
afterEach(() => {
  hideToast();
  dispose();
});

const box = () => document.querySelector<HTMLElement>('#toast');

describe('toast', () => {
  test('shows text as text, and the close button hides it', () => {
    toast('Saved <b>not bold</b>');
    flush();
    expect(box()!.querySelector('span')!.textContent).toBe('Saved <b>not bold</b>');
    box()!.querySelector<HTMLElement>('.x')!.click();
    flush();
    expect(box()).toBeNull();
  });

  test('JSX content keeps its click handlers; a new notice replaces the old', () => {
    let clicked = 0;
    toast('First');
    toast(
      <>
        <span>Ready.</span>
        <button id="go" onClick={() => clicked++}>
          Go
        </button>
      </>,
    );
    flush();
    expect(box()!.textContent).not.toContain('First');
    document.querySelector<HTMLElement>('#go')!.click();
    expect(clicked).toBe(1);
    hideToast();
    flush();
    expect(box()).toBeNull();
  });

  test('hides by itself after the given time', async () => {
    toast('Brief', 30);
    flush();
    expect(box()).not.toBeNull();
    await new Promise((r) => setTimeout(r, 60));
    flush();
    expect(box()).toBeNull();
  });
});
