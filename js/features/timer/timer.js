// Rest timer: a countdown bar at the bottom of the screen that beeps (and vibrates where
// the phone allows) when the rest is over.

import { $ } from '../../shared/dom.js';
import { mmss } from '../../shared/format.js';

let tEnd = 0, tInt = null, ac = null;

/** Start (or restart) the rest timer. Call from a tap, so the beep is allowed to play. */
export function start(seconds) {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* no sound */ }
  tEnd = Date.now() + seconds * 1000;
  $('timer').className = 'on';
  document.body.classList.add('timing');
  clearInterval(tInt); tick(); tInt = setInterval(tick, 250);
}

function tick() {
  const left = Math.ceil((tEnd - Date.now()) / 1000);
  if (left > 0) { $('tleft').textContent = mmss(left); return; }
  clearInterval(tInt);
  $('tleft').textContent = 'Rest done';
  $('timer').className = 'on done';
  try { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.4); } catch (e) { /* no sound */ }
  try { if (navigator.vibrate) navigator.vibrate(300); } catch (e) { /* no vibration */ }
}

function stop() {
  clearInterval(tInt);
  $('timer').className = '';
  document.body.classList.remove('timing');
}

export function mount() {
  $('tplus').addEventListener('click', () => { if (Date.now() > tEnd) start(30); else { tEnd += 30000; tick(); } });
  $('tstop').addEventListener('click', stop);
}
