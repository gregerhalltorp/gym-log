// The App root: header, tab bar, the screen for the current URL, the notice and the rest
// timer. The router renders it around every screen (main.tsx); routes are in routes.tsx.

import { Connection } from '@features/latest';
import { Welcome } from '@features/saving';
import { TimerBar } from '@features/timer';
import type { AppContext } from '@shared/context';
import { Toast } from '@shared/toast';
import { type Navigator, useLocation, useNavigate } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';
import { pathFor } from './routes';

export interface AppProps {
  /** The routed screen. */
  children?: JSX.Element;
  /** Receives the router's navigate(), which ctx.navigate() uses. */
  onNavigator: (navigate: Navigator) => void;
  ctx: AppContext;
  /** There's no account on this phone yet: only the way to one. */
  needsAccount: () => boolean;
}

export function App(props: AppProps) {
  props.onNavigator(useNavigate());
  const location = useLocation();
  return (
    <>
      <div class={['top', { alone: props.needsAccount() }]}>
        <div class="wrap">
          <h1>Gym log</h1>
          {/* The router marks the tab for the current URL, or a URL under it, with data-active. */}
          <Show when={!props.needsAccount()}>
            <nav id="nav">
              <a href={pathFor('train')} data-v="train">
                Train
              </a>
              <a href={pathFor('history')} data-v="history">
                History
              </a>
              <a href={pathFor('program')} data-v="program">
                Program
              </a>
              <Connection ctx={props.ctx} />
              {/* biome-ignore lint/a11y/useAnchorContent: it has an aria-label */}
              <a
                href={pathFor('app')}
                data-v="app"
                class="gear"
                aria-label="App: backup and version"
              >
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                  <path
                    fill="currentColor"
                    fill-rule="evenodd"
                    d="M19.92 9.89 L22.35 10.22 L22.35 13.78 L19.92 14.11 L19.09 16.11 L20.57 18.06 L18.06 20.57 L16.11 19.09 L14.11 19.92 L13.78 22.35 L10.22 22.35 L9.89 19.92 L7.89 19.09 L5.94 20.57 L3.43 18.06 L4.91 16.11 L4.08 14.11 L1.65 13.78 L1.65 10.22 L4.08 9.89 L4.91 7.89 L3.43 5.94 L5.94 3.43 L7.89 4.91 L9.89 4.08 L10.22 1.65 L13.78 1.65 L14.11 4.08 L16.11 4.91 L18.06 3.43 L20.57 5.94 L19.09 7.89 Z M15.5 12 A3.5 3.5 0 1 0 8.5 12 A3.5 3.5 0 1 0 15.5 12 Z"
                  />
                </svg>
              </a>
            </nav>
          </Show>
        </div>
      </div>
      <main class="wrap">
        <Show
          when={!props.needsAccount() || location.pathname === pathFor('app')}
          fallback={<Welcome ctx={props.ctx} />}
        >
          {props.children}
        </Show>
      </main>
      <Toast />
      <TimerBar />
    </>
  );
}
