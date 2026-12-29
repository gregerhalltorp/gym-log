// The page's entry point (index.html loads it): start the app, and follow other tabs.

import './styles/base.css';
import './styles/components.css';
import { account } from '@features/account';
import { $ } from '@shared/dom';
import * as store from '@shared/store';
import { startApp } from './start';

// Before the router: coming back from Google's login, its answer is in our address.
void account.start();

const { ctx } = startApp({ root: $('root') });

// Another tab or window saved: take its data. Train keeps a session that's being typed here.
window.addEventListener('storage', (ev) => {
  if (ev.key !== store.KEY || !ev.newValue) return;
  try {
    const next = store.parse(ev.newValue);
    if (next) ctx.replaceData(next, { external: true });
  } catch {
    /* not ours */
  }
});
