// The page's entry point (index.html loads it): start the app, and follow other tabs.

import './styles/base.css';
import './styles/components.css';
import { $ } from '@shared/dom';
import * as store from '@shared/store';
import { startApp } from './start';

const { ctx } = startApp({ root: $('root') });

// Another tab or window saved: take its data. Train keeps a session that's being typed here.
window.addEventListener('storage', ev => {
  if (ev.key !== store.KEY || !ev.newValue) return;
  try {
    const next = store.parse(ev.newValue);
    if (next) ctx.replaceData(next, { external: true });
  } catch { /* not ours */ }
});
