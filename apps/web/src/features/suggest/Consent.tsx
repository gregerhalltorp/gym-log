// The privacy question, before anything is sent for the first time.

import { PrivacyNotice } from '@features/account';
import { Show } from 'solid-js';
import type { Parts } from './parts';

export function Consent(props: { parts: Parts }) {
  return (
    <div class="consent" id="sconsent">
      <h2>Before anything is sent</h2>
      <div class="panel">
        <PrivacyNotice />
      </div>
      <p class="mute">
        You’re asked once. Your log is then saved with your account too. You can change your mind at
        any time, under Account on the App page.
      </p>
      <Show when={props.parts.ctx.data().settings.privacy}>
        <p class="mute">This has changed since you last said yes.</p>
      </Show>
      <button class="btn pri big" id="syes" onClick={() => props.parts.consent.yes()}>
        Yes, go ahead
      </button>
      <button class="btn" id="sno" onClick={() => props.parts.consent.no()}>
        Not now
      </button>
    </div>
  );
}
