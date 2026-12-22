// Shell: loads the data, mounts the slices, and handles the tabs and navigation between them.
// Each slice lives in js/features/<slice>/ and is used only through its index.js.
// See docs/architecture.md.

import { $, initToast, toast } from './shared/dom.js';
import * as store from './shared/store.js';
import * as train from './features/train/index.js';
import * as history from './features/history/index.js';
import * as programs from './features/programs/index.js';
import * as exercises from './features/exercises/index.js';
import * as backup from './features/backup/index.js';
import * as updates from './features/updates/index.js';
import * as timer from './features/timer/index.js';

let data = store.load();
let current = null, view = null, programTab = 'programs';

const ctx = {
  data: () => data,
  save: () => store.save(data),
  /** Replace all data (after an import) and let the slices start over from it. */
  replaceData(next, { external = false } = {}) {
    data = next;
    const ok = external || store.save(data);
    for (const s of Object.values(views)) if (s.reset) s.reset({ external });
    return ok;
  },
  navigate,
  toast,
  /** Save anything a slice is holding (before a reload or an export). */
  flush: () => { if (current && current.hide) current.hide(); },
};

initToast();
timer.mount(ctx);
const views = {
  train: train.mount(ctx),
  history: history.mount(ctx),
  programs: programs.mount(ctx),
  exercises: exercises.mount(ctx),
  app: backup.mount(ctx),
};
updates.mount(ctx);

/** Show a view: 'train', 'history', 'program' (last used of programs/exercises), 'programs', 'exercises' or 'app'. */
function navigate(v, params) {
  if (v === 'program') v = programTab;
  if (current && current.hide) current.hide();
  view = v; current = views[v];
  const inProgram = v === 'programs' || v === 'exercises';
  if (inProgram) programTab = v;
  for (const s of ['train', 'history', 'program', 'app']) $(s).hidden = s !== (inProgram ? 'program' : v);
  $('programs').hidden = v !== 'programs';
  $('exercises').hidden = v !== 'exercises';
  for (const b of $('pmode').children) b.setAttribute('aria-pressed', b.dataset.m === v);
  const tab = inProgram ? 'program' : v;
  for (const b of $('nav').children) { if (b.dataset.v === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  current.show(params);
  scrollTo(0, 0);
}

$('nav').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) navigate(b.dataset.v); });
$('pmode').addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) navigate(b.dataset.m); });

// Another tab or window saved: take its data, keeping a session that's being typed here.
addEventListener('storage', ev => {
  if (ev.key !== store.KEY || !ev.newValue) return;
  try { ctx.replaceData(JSON.parse(ev.newValue), { external: true }); } catch (e) { return; }
  if (view !== 'programs' && view !== 'exercises') current.show();
});

navigate('train');
