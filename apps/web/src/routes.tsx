// The app's routes: which screen each URL shows, with hash URLs (…/gym-log/#/history) so
// GitHub Pages and the offline service worker only ever serve index.html. See docs/routing.md.

import type { ChangeProps } from '@features/suggest';
import type { TrainProps } from '@features/train';
import type { Slice, View, ViewParams } from '@shared/context';
import { createRouter, hashHistory, type RouterHistory, useNavigate } from '@solidjs/router';
import { today } from '@trana/core/format';
import { onSettled } from 'solid-js';

/** The screens, created once in main.tsx. */
export interface Screens {
  train: Slice<TrainProps>;
  history: Slice;
  programs: Slice;
  exercises: Slice;
  limits: Slice;
  suggest: Slice;
  change: Slice<ChangeProps>;
  app: Slice;
}

/** The URL for a view; what ctx.navigate() goes to. */
export function pathFor(view: View, params: ViewParams = {}): string {
  switch (view) {
    case 'train':
      return params.program
        ? `/train/${encodeURIComponent(params.program)}/${encodeURIComponent(params.date || today())}${params.n && params.n > 1 ? `/${params.n}` : ''}`
        : '/train';
    case 'programs':
      return '/program/programs';
    case 'exercises':
      return '/program/exercises';
    case 'limits':
      return '/program/limits';
    case 'suggest':
      return '/program/suggest';
    case 'change':
      return `/program/change/${encodeURIComponent(params.program ?? '')}`;
    default:
      return `/${view}`;
  }
}

/** Go somewhere else as soon as this is shown, replacing the history entry. */
function Go(props: { to: () => string }) {
  const navigate = useNavigate();
  onSettled(() => {
    navigate(props.to(), { replace: true });
  });
  return null;
}

export function createAppRouter(screens: Screens, history: RouterHistory = hashHistory()) {
  type Part = 'programs' | 'exercises' | 'limits';
  /** The Program tab opens whichever of its parts was used last. */
  let programTab: Part = 'programs';

  /** A screen in its section; it saves what's pending when you leave it. */
  function screen<P extends Record<string, unknown>>(id: string, slice: Slice<P>) {
    return (props: P) => {
      onSettled(() => () => slice.leave?.());
      return (
        <section id={id}>
          <slice.View {...props} />
        </section>
      );
    };
  }

  /** Programs, Exercises or Limits, under the toggle that switches between them. */
  function programScreen(which: Part) {
    const slice = screens[which];
    return () => {
      programTab = which; // a plain variable, not state: read only by the next visit to #/program
      onSettled(() => () => slice.leave?.());
      return (
        <section id="program">
          <div class="seg" id="pmode">
            {/* `replace`: the toggle swaps the history entry, so back leaves the Program tab */}
            <a href={pathFor('programs')} replace data-m="programs">
              Programs
            </a>
            <a href={pathFor('exercises')} replace data-m="exercises">
              Exercises
            </a>
            <a href={pathFor('limits')} replace data-m="limits">
              Limits
            </a>
          </div>
          <div id={which}>
            <slice.View />
          </div>
        </section>
      );
    };
  }

  return createRouter({
    history,
    routes: [
      // One route for both, so Train stays on screen when its URL changes.
      {
        path: ['/train', '/train/:program/:date', '/train/:program/:date/:n'],
        component: screen('train', screens.train),
      },
      { path: '/history', component: screen('history', screens.history) },
      { path: '/program', component: () => <Go to={() => pathFor(programTab)} /> },
      { path: '/program/programs', component: programScreen('programs') },
      { path: '/program/exercises', component: programScreen('exercises') },
      { path: '/program/limits', component: programScreen('limits') },
      { path: '/program/suggest', component: screen('suggest', screens.suggest) },
      { path: '/program/change/:program', component: screen('change', screens.change) },
      { path: '/app', component: screen('app', screens.app) },
      // #/, an old or mistyped URL: Train.
      { path: '*', component: () => <Go to={() => '/train'} /> },
    ],
  });
}
