// Shell: loads the data, mounts the slices, and handles the tabs and navigation between them.
// Each slice lives in src/features/<slice>/ and is used only through its index.ts.
// See docs/architecture.md.

import './styles/base.css';
import './styles/components.css';
import { $ } from '@shared/dom';
import { mountToast, toast } from '@shared/toast';
import * as store from '@shared/store';
import { createAppData } from '@shared/app-data';
import type { AppContext, SliceView, View, ViewParams } from '@shared/context';
import type { Data } from '@shared/types';
import * as train from '@features/train';
import * as history from '@features/history';
import * as programs from '@features/programs';
import * as exercises from '@features/exercises';
import * as backup from '@features/backup';
import * as updates from '@features/updates';
import * as timer from '@features/timer';

type TabView = Exclude<View, 'program'>;

const appData = createAppData(store.load(), store.save);
let current: SliceView | null = null, view: TabView | null = null, programTab: 'programs' | 'exercises' = 'programs';

const ctx: AppContext = {
  data: () => appData.data,
  update: change => appData.update(change),
  replaceData(next, { external = false } = {}) {
    const ok = appData.replace(next, { persist: !external });
    for (const s of Object.values(views)) s.reset?.({ external });
    return ok;
  },
  navigate,
  toast,
  flush: () => current?.hide?.(),
};

mountToast($('toast-root'));
timer.mount();
const views: Record<TabView, SliceView> = {
  train: train.mount(ctx),
  history: history.mount(ctx),
  programs: programs.mount(ctx),
  exercises: exercises.mount(ctx),
  app: backup.mount(ctx),
};
updates.mount(ctx);

/** Show a view; 'program' opens whichever of Programs/Exercises was used last. */
function navigate(target: View, params?: ViewParams): void {
  const v: TabView = target === 'program' ? programTab : target;
  current?.hide?.();
  view = v; current = views[v];
  const inProgram = v === 'programs' || v === 'exercises';
  if (inProgram) programTab = v;
  const section = inProgram ? 'program' : v;
  for (const s of ['train', 'history', 'program', 'app']) $(s).hidden = s !== section;
  $('programs').hidden = v !== 'programs';
  $('exercises').hidden = v !== 'exercises';
  for (const b of $('pmode').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.m === v));
  for (const b of $('nav').children) {
    if ((b as HTMLElement).dataset.v === section) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  }
  current.show(params);
  scrollTo(0, 0);
}

$('nav').addEventListener('click', ev => {
  const b = (ev.target as Element).closest<HTMLElement>('button');
  if (b?.dataset.v) navigate(b.dataset.v as View);
});
$('pmode').addEventListener('click', ev => {
  const b = (ev.target as Element).closest<HTMLElement>('button');
  if (b?.dataset.m) navigate(b.dataset.m as View);
});

// Another tab or window saved: take its data, keeping a session that's being typed here.
window.addEventListener('storage', ev => {
  if (ev.key !== store.KEY || !ev.newValue) return;
  try { ctx.replaceData(JSON.parse(ev.newValue) as Data, { external: true }); } catch { return; }
  if (view !== 'programs' && view !== 'exercises') current?.show();
});

navigate('train');
