// The page's entry point (index.html loads it): start the app, and follow other tabs.

import './styles/base.css';
import './styles/components.css';
import { $ } from '@shared/dom';
import * as store from '@shared/store';
import type { Data } from '@shared/types';
import { startApp } from './start';

const { ctx } = startApp({ root: $('root') });

// Another tab or window saved: take its data. Train keeps a session that's being typed here.
window.addEventListener('storage', ev => {
  if (ev.key !== store.KEY || !ev.newValue) return;
  try { ctx.replaceData(JSON.parse(ev.newValue) as Data, { external: true }); } catch { /* not ours */ }
});
