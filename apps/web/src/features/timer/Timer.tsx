// Rest timer: a countdown bar at the bottom of the screen that beeps (and vibrates where
// the phone allows) when the rest is over. Arithmetic in countdown.ts.

import './timer.css';
import { mmss } from '@trana/core/format';
import { createSignal, onSettled } from 'solid-js';
import { plus30, secondsLeft } from './countdown';

type State = 'off' | 'on' | 'done';

const [state, setState] = createSignal<State>('off');
const [left, setLeft] = createSignal(0);
/** When the rest ends. A plain number: the interval reads it, nothing on screen does. */
let endAt = 0;
let interval: ReturnType<typeof setInterval> | undefined;
let audio: AudioContext | null = null;

/** Start (or restart) the rest timer. Call from a tap, so the beep is allowed to play. */
export function start(seconds: number): void {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audio = audio || new Ctx();
      void audio.resume();
    }
  } catch {
    /* no sound */
  }
  run(Date.now() + seconds * 1000);
}

function run(end: number): void {
  endAt = end;
  setState('on');
  document.body.classList.add('timing'); // makes room for the bar (timer.css)
  clearInterval(interval);
  tick();
  interval = setInterval(tick, 250);
}

function tick(): void {
  const l = secondsLeft(endAt, Date.now());
  setLeft(l);
  if (l > 0) return;
  clearInterval(interval);
  setState('done');
  try {
    if (audio) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.2;
      o.connect(g).connect(audio.destination);
      o.start();
      o.stop(audio.currentTime + 0.4);
    }
  } catch {
    /* no sound */
  }
  try {
    navigator.vibrate?.(300);
  } catch {
    /* no vibration */
  }
}

export function stop(): void {
  clearInterval(interval);
  setState('off');
  document.body.classList.remove('timing');
}

function more(): void {
  if (state() === 'done') start(30);
  else run(plus30(endAt, Date.now()));
}

/** How many others are showing the rest right now; then the bar stays away. */
const [others, setOthers] = createSignal(0);
/** For a screen that shows the rest in a place of its own. */
export function useRest() {
  onSettled(() => {
    setOthers((n) => n + 1);
    return () => setOthers((n) => n - 1);
  });
  return { state, left, start, stop, more };
}

/** The bar itself; the App root renders it once. */
export function TimerBar() {
  return (
    <div id="timer" class={{ on: state() !== 'off' && !others(), done: state() === 'done' }}>
      <div class="wrap">
        <span id="tleft" role="timer">
          {state() === 'done' ? 'Rest done' : mmss(left())}
        </span>
        <button id="tplus" onClick={more}>
          +30 s
        </button>
        <button id="tstop" onClick={stop}>
          Stop
        </button>
      </div>
    </div>
  );
}
