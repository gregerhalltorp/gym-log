// Rest timer: a countdown bar at the bottom of the screen that beeps (and vibrates where
// the phone allows) when the rest is over.

import './timer.css';
import { $ } from '@shared/dom';
import { mmss } from '@shared/format';

let tEnd = 0, ac: AudioContext | null = null;
let tInt: ReturnType<typeof setInterval> | undefined;

/** Start (or restart) the rest timer. Call from a tap, so the beep is allowed to play. */
export function start(seconds: number): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) { ac = ac || new Ctx(); void ac.resume(); }
  } catch { /* no sound */ }
  tEnd = Date.now() + seconds * 1000;
  $('timer').className = 'on';
  document.body.classList.add('timing');
  clearInterval(tInt); tick(); tInt = setInterval(tick, 250);
}

function tick(): void {
  const left = Math.ceil((tEnd - Date.now()) / 1000);
  if (left > 0) { $('tleft').textContent = mmss(left); return; }
  clearInterval(tInt);
  $('tleft').textContent = 'Rest done';
  $('timer').className = 'on done';
  try {
    if (ac) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.4); }
  } catch { /* no sound */ }
  try { navigator.vibrate?.(300); } catch { /* no vibration */ }
}

function stop(): void {
  clearInterval(tInt);
  $('timer').className = '';
  document.body.classList.remove('timing');
}

export function mount(): void {
  $('tplus').addEventListener('click', () => { if (Date.now() > tEnd) start(30); else { tEnd += 30000; tick(); } });
  $('tstop').addEventListener('click', stop);
}
