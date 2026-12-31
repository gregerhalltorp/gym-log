// What there is before there's an account on this phone: log in, or choose what to do with the
// log that's here. In place of every screen but the App page, where a log can be exported.

import type { AppContext } from '@shared/context';
import { Show } from 'solid-js';
import { AccountPanel } from './AccountPanel';
import { count, isNothing, recordsOf } from './records';
import { countText } from './text';

export function Welcome(props: { ctx: AppContext }) {
  const mine = () => count(recordsOf(props.ctx.data()).values());
  return (
    <section id="welcome">
      <h2>Your programs and workouts, on every phone</h2>
      <p>
        Write your own programs, or get help from Claude, an AI. Log what you lift, also without a
        connection, and see how it develops.
      </p>
      <AccountPanel flush={() => props.ctx.flush()} back="#/train" />
      <Show when={!isNothing(mine())}>
        <p class="mute" id="wmine">
          There’s a log on this phone: {countText(mine())}. It stays here until you’ve said what to
          do with it.{' '}
          <button class="inl" onClick={() => props.ctx.navigate('app')}>
            Export it
          </button>
        </p>
      </Show>
    </section>
  );
}
