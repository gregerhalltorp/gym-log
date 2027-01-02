// Component tests for the Train screen, in happy-dom (see test/solid-setup.ts).
// The screen is shown with a fake shell; data is the example programs plus made-up sessions.

import { afterEach, beforeEach, describe, expect, setSystemTime, test } from 'bun:test';
import type { Slice } from '@shared/context';
import type { Summary } from '@trana/api';
import { clone, sessionsOn } from '@trana/core/data';
import { today } from '@trana/core/format';
import { exampleData } from '@trana/core/testing';
import type { Data, Session } from '@trana/core/types';
import { createSignal, flush, snapshot } from 'solid-js';
import { type FakeContext, fakeContext } from '../../../../test/fake-context';
import { answered, type FakeLatest, fakeLatest } from '../../../../test/fake-latest';
import { fakeWorkouts } from '../../../../test/fake-workouts';
import { type Screen, screen } from '../../../../test/screen';
import { create, type TrainProps } from '../Train';

let fake: FakeContext;
const old: Session = {
  id: 'b52166c5-baab-4d29-a7d9-2563f359ddc8',
  date: '2026-12-01',
  started: 0,
  program: 'squat-focus',
  programName: 'Squat focus',
  entries: [
    {
      slot: 's1',
      exercise: 'hack-squat',
      name: 'Hack squat',
      sets: [{ w: 30, r: 8 }],
      note: '',
      skipped: false,
    },
  ],
};
/** Prepares the workouts, and sums up a finished one. */
let server: FakeLatest;
let view: Screen | undefined;
let train: Slice<TrainProps>;
/** The route params Train is shown with (#/train/:program/:date). */
const [params, setParams] = createSignal<TrainProps['params']>({});
const data = () => fake.ctx.data();

const summary: Summary = {
  exercises: 1,
  sets: 2,
  skipped: 0,
  kg: 800,
  worked: {
    scale: [0, 2, 3, 4, 5],
    muscles: [
      { muscle: 'quads', sets: 2, step: 2, main: true, from: [{ name: 'Hack squat', sets: 2 }] },
    ],
    unknown: [],
  },
};

async function setUp(prepare: (d: Data) => void = () => {}, canSave = true): Promise<void> {
  view?.hide(); // some tests set up twice
  setParams({});
  const initial = exampleData();
  prepare(initial);
  fake = fakeContext(initial, canSave);
  server = fakeLatest((path) => [
    200,
    path.startsWith('/v1/workouts') ? fakeWorkouts(snapshot(data()) as Data) : summary,
  ]);
  train = create(fake.ctx, server.latest);
  view = screen(train, () => ({ params: params() }));
  view.show();
  await settle(); // Train opens what the URL asks for as its own task
  await answered(flush);
}
afterEach(() => view?.hide());

const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
const pressed = () =>
  all('.prog')
    .filter((b) => b.getAttribute('aria-pressed') === 'true')
    .map((b) => b.querySelector('b')!.textContent);
/** A set's field, "#w-0-1": opens the exercise and taps the set if it has to. */
function fieldAt(sel: string): HTMLInputElement {
  const [, e, i] = /-(\d+)-(\d+)$/.exec(sel)!;
  if (!$(sel) && $(`.entry[data-e="${e}"] .ebody`) === null)
    click(`.entry[data-e="${e}"] [data-a="open"]`);
  if (!$(sel)) click(`.entry[data-e="${e}"] [data-s="${i}"]`);
  return $<HTMLInputElement>(sel);
}
function type(sel: string, text: string): void {
  const el = fieldAt(sel);
  el.value = text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
  flush();
}
/** A set that isn't being done, as a line: "40 kg × 8". */
const line = (e: number, i: number) =>
  $(`.entry[data-e="${e}"] [data-s="${i}"]`).textContent.slice(1);
function openEntry(e: number): void {
  if ($(`.entry[data-e="${e}"] .ebody`) === null) click(`.entry[data-e="${e}"] [data-a="open"]`);
}
/** Something under More. */
function more(e: number, action: string): void {
  openEntry(e);
  if ($(`.entry[data-e="${e}"] .more`) === null) click(`.entry[data-e="${e}"] [data-a="more"]`);
  click(`.entry[data-e="${e}"] [data-a="${action}"]`);
}
/** Let a URL change be handled (it runs as its own task, like a tap). */
async function settle(): Promise<void> {
  flush();
  await Promise.resolve();
  flush();
}
/** Open Train again, and let the server answer. */
async function comeBack(): Promise<void> {
  view!.show();
  await settle();
  await answered(flush);
}
function click(sel: string): void {
  $<HTMLButtonElement>(sel).click();
  flush();
}

describe('when something arrives from another phone', () => {
  const field = () => fieldAt('#w-0-1');
  /** What saving does with news from the account (features/saving). */
  function arrives(change: (d: Data) => void): void {
    const next = clone(snapshot(data()) as Data);
    change(next);
    fake.ctx.replaceData(next, { external: true });
    train.reset!({ external: true });
    flush();
  }
  beforeEach(() => setUp());

  test('a field that’s just been tapped stays, with the focus, and what’s typed is saved', async () => {
    const before = field();
    before.focus();
    arrives((d) => {
      d.sessions[old.id] = old;
    });
    expect(field()).toBe(before);
    expect(document.activeElement).toBe(before);
    expect(pressed()).toEqual(['Squat focus']);
    type('#w-0-1', '45');
    view!.hide();
    expect(sessionsOn(data(), today(), 'squat-focus')[0]!.entries[0]!.sets[1]!.w).toBe(45);
  });

  test('the same workout, changed there, is updated in place', async () => {
    type('#w-0-1', '45');
    view!.hide(); // saves it
    const saved = clone(snapshot(data()) as Data);
    await setUp((d) => Object.assign(d, saved)); // the app is opened again
    const before = field();
    expect(before.value).toBe('45');
    arrives((d) => {
      const s = Object.values(d.sessions)[0]!;
      s.entries[0]!.sets = [
        { w: 50, r: 8 },
        { w: 55, r: 6 },
      ];
    });
    expect(field()).toBe(before);
    expect(before.value).toBe('55');
    expect(all('.entry[data-e="0"] .set')).toHaveLength(2);
    arrives((d) => {
      Object.values(d.sessions)[0]!.finished = 1;
    });
    expect(all('#finished')).toHaveLength(1);
  });
});

describe('a workout that has been deleted', () => {
  const field = () => fieldAt('#w-0-0');
  const deleteAll = () =>
    fake.ctx.update((d) => {
      d.sessions = {};
    });
  beforeEach(async () => {
    await setUp();
    type('#w-0-0', '40');
    train.leave!(); // saves it
  });

  test('isn’t on screen when you come back from History, and typing doesn’t bring it back', async () => {
    view!.hide();
    deleteAll();
    view!.show();
    await settle();
    expect(field().value).toBe('');
    type('#w-0-1', '50');
    train.leave!();
    const saved = Object.values(data().sessions);
    expect(saved.map((s) => s.entries[0]!.sets.slice(0, 2).map((x) => x.w))).toEqual([[null, 50]]);
  });

  test('nor when the address names it', async () => {
    view!.hide();
    deleteAll();
    setParams({ program: 'squat-focus', date: today() });
    view!.show();
    await settle();
    expect(field().value).toBe('');
  });

  test('deleted on another phone: gone here too, unless something is being typed', () => {
    deleteAll();
    type('#w-0-1', '50');
    train.reset!({ external: true });
    flush();
    expect([field().value, fieldAt('#w-0-1').value]).toEqual(['40', '50']);
    train.leave!();
    deleteAll();
    train.reset!({ external: true });
    flush();
    expect(field().value).toBe('');
  });
});

describe('changes made elsewhere in the app', () => {
  beforeEach(() => setUp());
  const addSlot = () =>
    fake.ctx.update((d) => {
      d.programs['squat-focus']!.slots.push({
        id: 'new',
        exercise: 'deadlift',
        sets: 2,
        reps: '5',
        rest: '',
        hint: '',
      });
    });
  async function visitProgram(): Promise<void> {
    view!.hide();
    addSlot();
    await comeBack();
  }

  test('an exercise added to the program shows up in a workout that’s going on', async () => {
    type('#w-0-0', '40');
    const cards = all('.entry').length;
    await visitProgram();
    expect(all('.entry')).toHaveLength(cards + 1);
    expect(fieldAt('#w-0-0').value).toBe('40');
  });

  test('also when there’s nothing worth saving yet, and that isn’t lost', async () => {
    click('.entry[data-e="0"] [data-a="add"]');
    const [cards, sets] = [all('.entry').length, all('.entry[data-e="0"] .set').length];
    await visitProgram();
    expect(all('.entry')).toHaveLength(cards + 1);
    expect(all('.entry[data-e="0"] .set')).toHaveLength(sets);
  });

  test('what couldn’t be saved stays on screen', async () => {
    await setUp(undefined, false);
    type('#w-0-0', '40');
    await visitProgram();
    expect(fieldAt('#w-0-0').value).toBe('40');
  });
});

describe('Train screen', () => {
  beforeEach(() => setUp());

  test('opens the program up next, marked, with a card per exercise', () => {
    expect(all('.prog').map((b) => b.querySelector('b')!.textContent)).toEqual([
      'Squat focus',
      'Hinge focus',
      'Strength and carries',
    ]);
    expect(pressed()).toEqual(['Squat focus']);
    expect($('.prog .nx').textContent).toBe('Up next');
    expect(all('.entry h3').map((h) => h.textContent)).toContain('Hack squat');
    expect($<HTMLInputElement>('#date').value).toBe(today());
  });

  test('saving doesn’t rebuild the program buttons', async () => {
    const before = all('.prog');
    type('#w-0-0', '40');
    train.leave!();
    flush();
    expect($('.prog .nx').textContent).toBe('In progress');
    expect(all('.prog')).toEqual(before);
    expect(all('.prog')[0]).toBe(before[0]!);
  });

  test('switching program shows its exercises', () => {
    click('.prog[data-p="hinge-focus"]');
    expect(pressed()).toEqual(['Hinge focus']);
    expect($('.entry h3').textContent).toBe('Romanian deadlift');
  });

  test('typed text is kept as typed, and saved as numbers', () => {
    type('#w-0-0', '17,');
    expect(fieldAt('#w-0-0').value).toBe('17,');
    type('#w-0-0', '17,5');
    type('#r-0-0', '8');
    train.leave!();
    flush();
    const s = sessionsOn(data(), today(), 'squat-focus')[0]!;
    expect(s.entries[0]!.sets[0]).toEqual({ w: 17.5, r: 8 });
    expect(fake.saves()).toBe(1);
    expect($('#saved').textContent).toBe('Saved');
  });

  test('nothing is saved for an untouched session', () => {
    train.leave!();
    flush();
    expect(Object.keys(data().sessions)).toEqual([]);
    expect(fake.saves()).toBe(0);
  });

  test('an added set starts from the weight of the one before; the last can be removed', () => {
    const sets = () => all('.entry[data-e="0"] .set').length;
    const before = sets();
    type(`#w-0-${before - 1}`, '20');
    click('.entry[data-e="0"] [data-a="add"]');
    expect(sets()).toBe(before + 1);
    expect(line(0, before)).toStartWith('20 kg');
    more(0, 'del');
    expect(sets()).toBe(before);
  });

  test('a renamed program shows when you come back, and the first save at once', async () => {
    view!.hide();
    fake.ctx.update((d) => {
      d.programs['hinge-focus']!.name = 'Hinge day';
    });
    await comeBack();
    expect(all('.prog b').map((b) => b.textContent)).toContain('Hinge day');
    expect($('.prog[data-p="squat-focus"] .nx')).not.toBeNull();
    type('#w-0-0', '20');
    train.leave!();
    flush();
    expect($('.prog[data-p="squat-focus"]').textContent).toContain('In progress');
  });

  test('skip and undo', () => {
    more(1, 'skip');
    expect(all('.entry.skipped').length).toBe(1);
    expect($('#tdone')).toBeNull(); // nothing is logged yet
    click('.entry[data-e="1"] [data-a="unskip"]');
    expect(all('.entry.skipped').length).toBe(0);
  });
});

describe('Train screen with history', () => {
  beforeEach(() =>
    setUp((d) => {
      d.sessions['2026-12-01_squat-focus'] = {
        id: '2026-12-01_squat-focus',
        date: '2026-12-01',
        started: 0,
        program: 'squat-focus',
        programName: 'Squat focus',
        updated: 1,
        entries: [
          {
            slot: 's1',
            exercise: 'hack-squat',
            name: 'Hack squat',
            note: 'Djupare',
            skipped: false,
            sets: [
              { w: 30, r: 8 },
              { w: 32.5, r: 8 },
            ],
          },
        ],
      };
    }),
  );

  test('the program done least recently is up next', () => {
    expect(pressed()).toEqual(['Hinge focus']);
  });

  test('shows last time, and starts from it', () => {
    click('.prog[data-p="squat-focus"]');
    expect($('.entry[data-e="0"] .last').textContent).toContain('Djupare');
    expect(fieldAt('#w-0-0').placeholder).toBe('32,5'); // the heaviest
    expect(fieldAt('#r-0-0').placeholder).toBe('8');
    expect(line(0, 1)).toBe('32,5 kg × 8');
  });

  test('opens a past session from History', async () => {
    setParams({ program: 'squat-focus', date: '2026-12-01' });
    await settle();
    expect(pressed()).toEqual(['Squat focus']);
    expect($<HTMLInputElement>('#date').value).toBe('2026-12-01');
    expect(fieldAt('#w-0-1').value).toBe('32,5');
  });
});

describe('how long it has been going', () => {
  const at = (hour: number, minute: number) =>
    setSystemTime(new Date(2026, 11, 22, hour, minute, 1));
  /** The clock on screen follows when you come back to the app. */
  function lookAt(hour: number, minute: number): string | undefined {
    at(hour, minute);
    document.dispatchEvent(new Event('visibilitychange'));
    flush();
    return document.querySelector('#elapsed')?.textContent;
  }
  beforeEach(async () => {
    at(17, 0);
    await setUp();
  });
  afterEach(() => {
    setSystemTime();
  });

  test('starts when the first thing is logged, stops at Finish, and goes on after "Not finished"', () => {
    expect(lookAt(17, 30)).toBeUndefined(); // only looking
    type('#w-0-0', '40');
    type('#r-0-0', '10');
    train.leave!();
    flush();
    expect(lookAt(18, 12)).toBe('42 min');
    click('#finish');
    expect($('#fsummary').textContent).toBe('42 min');
    expect(lookAt(18, 30)).toBeUndefined();
    expect($('#fsummary').textContent).toBe('42 min');
    click('#unfinish');
    expect(lookAt(18, 35)).toBe('1 h 5 min');
    click('#finish');
    expect($('#fsummary').textContent).toBe('1 h 5 min');
  });
});

describe('Train left open overnight', () => {
  const shownDate = () => $<HTMLInputElement>('#date').value;
  /** Come back to the app (the phone was locked, or another app was open) at this time. */
  async function returnAt(day: number, hour: number): Promise<void> {
    setSystemTime(new Date(2026, 11, day, hour));
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
  }
  beforeEach(async () => {
    setSystemTime(new Date(2026, 11, 22, 18));
    await setUp();
  });
  afterEach(() => {
    setSystemTime();
  });

  test('moves to today and the program up next; yesterday’s sets stay on yesterday', async () => {
    type('#w-0-0', '40');
    await returnAt(23, 9);
    expect(shownDate()).toBe('2026-12-23');
    expect(pressed()).toEqual(['Hinge focus']);
    expect(Object.values(data().sessions).map((s) => [s.date, s.program])).toEqual([
      ['2026-12-22', 'squat-focus'],
    ]);
  });

  test('also when Train is opened from another tab', async () => {
    view!.hide();
    await returnAt(23, 9);
    view!.show();
    await settle();
    expect(shownDate()).toBe('2026-12-23');
  });

  test('a session opened from History gives way too, and leaves the URL', async () => {
    setParams({ program: 'squat-focus', date: '2026-12-22' });
    await settle();
    await returnAt(23, 9);
    expect(shownDate()).toBe('2026-12-23');
    expect(fake.went.at(-1)).toEqual(['train', undefined]);
  });

  test('a date you picked stays', async () => {
    const el = $<HTMLInputElement>('#date');
    el.value = '2026-12-10';
    el.dispatchEvent(new Event('change', { bubbles: true }));
    flush();
    await returnAt(23, 9);
    expect(shownDate()).toBe('2026-12-10');
  });

  test('a workout past midnight stays on the day it started, then moves on', async () => {
    setSystemTime(new Date(2026, 11, 22, 23, 50));
    type('#w-0-0', '40');
    await returnAt(23, 0);
    expect(shownDate()).toBe('2026-12-22');
    await returnAt(23, 9);
    expect(shownDate()).toBe('2026-12-23');
  });
});

describe('finishing, and a second session', () => {
  beforeEach(() => setUp());
  const first = () => sessionsOn(data(), today(), 'squat-focus')[0];
  const second = () => sessionsOn(data(), today(), 'squat-focus')[1];

  test('Finish needs something logged, then shows a summary and moves "Up next" on', () => {
    expect($<HTMLButtonElement>('#finish').disabled).toBe(true);
    type('#w-0-0', '40');
    type('#r-0-0', '10');
    click('#finish');
    expect(first()!.finished).toBeGreaterThan(0);
    expect($('#fnext').textContent).toBe('Up next: Hinge focus');
    expect($('.prog[data-p="hinge-focus"] .nx').textContent).toBe('Up next');
    expect($('#finish')).toBeNull();
  });

  test('the summary and the muscles come from the server', async () => {
    type('#r-0-0', '10');
    click('#finish');
    expect($('#fwait').textContent).toBe('Adding it up…');
    await answered(flush);
    expect(server.asked).toContain(`/v1/sessions/${first()!.id}/summary`);
    expect($('#fsummary').textContent).toBe('1 exercise · 2 sets · 800 kg lifted');
    expect($('#finished [data-muscle="quads"]').getAttribute('class')).toContain('m2');
    expect($('#fwait')).toBeNull();
  });
  test('without a connection it’s still finished, and says when the rest comes', async () => {
    server.answer = () => 'offline';
    type('#r-0-0', '10');
    click('#finish');
    await answered(flush);
    expect($('#finished h2').textContent).toBe('Session finished');
    expect($('#fwait').textContent).toStartWith('No connection.');
    expect($('#finished .musclemap')).toBeNull();
  });

  test('a finished workout is locked until "Not finished"', () => {
    type('#w-0-0', '40');
    click('#finish');
    const fields = () => all('.entry input, .entry select') as HTMLInputElement[];
    expect($('#wbar')).toBeNull();
    openEntry(0);
    expect(fields()).toEqual([]);
    expect(line(0, 0)).toBe('40 kg');
    expect(line(0, 1)).toBe('–'); // not what it would have started from
    expect(all('.entry [data-a="add"], .entry [data-a="skip"], .entry [data-a="rest"]')).toEqual(
      [],
    );
    click('.entry[data-e="0"] [data-s="0"]');
    expect(fields()).toEqual([]);
    click('#unfinish');
    expect($('#wbar')).not.toBeNull();
    type('#w-0-0', '45');
    train.leave!();
    expect(first()!.entries[0]!.sets[0]!.w).toBe(45);
  });

  test('an older one is opened for changes with "Edit", and stays finished', async () => {
    await setUp((d) => {
      d.sessions = { [old.id]: { ...old, finished: 1 } };
    });
    setParams({ program: old.program, date: old.date });
    await settle();
    openEntry(0);
    expect([line(0, 0), $('#unfinish').textContent]).toEqual(['30 kg × 8', 'Edit']);
    click('#unfinish');
    expect($('#unfinish').textContent).toBe('Done');
    type('#w-0-0', '45');
    click('#unfinish');
    expect(line(0, 0)).toBe('45 kg × 8');
    expect(data().sessions[old.id]).toMatchObject({ finished: 1 });
    expect(data().sessions[old.id]!.entries[0]!.sets[0]!.w).toBe(45);
  });

  test('an exercise added to the program afterwards shows up, and can be logged after "Not finished"', async () => {
    type('#w-0-0', '40');
    click('#finish');
    const cards = all('.entry').length;
    view!.hide();
    fake.ctx.update((d) => {
      d.programs['squat-focus']!.slots.push({
        id: 'new',
        exercise: 'deadlift',
        sets: 2,
        reps: '5',
        rest: '',
        hint: '',
      });
    });
    await comeBack();
    expect(all('.entry')).toHaveLength(cards + 1);
    click('#unfinish');
    type(`#w-${cards}-0`, '80');
    train.leave!();
    expect(first()!.entries.at(-1)).toMatchObject({ slot: 'new', exercise: 'deadlift' });
    expect(sessionsOn(data(), today(), 'squat-focus')).toHaveLength(1);
  });

  test('"Not finished" takes it back', () => {
    type('#w-0-0', '40');
    click('#finish');
    click('#unfinish');
    expect(first()!.finished).toBeUndefined();
    expect($('#finished')).toBeNull();
    expect($('.prog[data-p="squat-focus"] .nx').textContent).toBe('In progress');
  });

  test('a new session starts empty and leaves the first one alone', async () => {
    type('#w-0-0', '40');
    click('#finish');
    click('#again');
    expect($('#finished')).toBeNull();
    expect(fieldAt('#w-0-0').value).toBe('');
    await answered(flush);
    expect(fieldAt('#w-0-0').placeholder).toBe('40');
    type('#w-0-0', '45');
    train.leave!();
    flush();
    expect(second()!.entries[0]!.sets[0]!.w).toBe(45);
    expect(second()!.finished).toBeUndefined();
    expect(first()!.entries[0]!.sets[0]!.w).toBe(40);
  });

  test('an empty new session is still there after a look at another tab', async () => {
    type('#w-0-0', '40');
    click('#finish');
    click('#again');
    view!.hide();
    view!.show();
    await settle();
    expect(fieldAt('#w-0-0').value).toBe('');
    expect($('#finished')).toBeNull();
  });

  test('tapping the program opens the latest; a URL opens the one it names', async () => {
    type('#w-0-0', '40');
    click('#finish');
    click('#again');
    type('#w-0-0', '45');
    click('.prog[data-p="hinge-focus"]');
    click('.prog[data-p="squat-focus"]');
    expect(fieldAt('#w-0-0').value).toBe('45');
    setParams({ program: 'squat-focus', date: today() });
    await settle();
    openEntry(0);
    expect(line(0, 0)).toBe('40 kg'); // finished, so not a field
    setParams({ program: 'squat-focus', date: today(), n: '2' });
    await settle();
    expect(fieldAt('#w-0-0').value).toBe('45');
  });

  test('restarting the app mid-workout goes back to that workout', async () => {
    click('.prog[data-p="hinge-focus"]');
    type('#w-0-0', '60');
    train.leave!();
    const saved = JSON.parse(JSON.stringify(data())) as Data;
    await setUp((d) => Object.assign(d, saved));
    expect(pressed()).toEqual(['Hinge focus']);
    expect(fieldAt('#w-0-0').value).toBe('60');
  });
});

describe('saving', () => {
  test('"Saved" shows for a moment', async () => {
    await setUp();
    expect($('#saved').textContent).toBe('');
    type('#w-0-0', '40');
    train.leave!();
    flush();
    expect($('#saved').textContent).toBe('Saved');
    await new Promise((r) => setTimeout(r, 1600));
    flush();
    expect($('#saved').textContent).toBe('');
  });

  test('looking at a session doesn’t save it again', async () => {
    await setUp();
    type('#w-0-0', '40');
    click('.prog[data-p="hinge-focus"]');
    expect(fake.saves()).toBe(1);
    click('.prog[data-p="squat-focus"]');
    click('.prog[data-p="hinge-focus"]');
    expect(fake.saves()).toBe(1);
  });

  test('a failed save says so in a notice that stays', async () => {
    await setUp(undefined, false);
    type('#w-0-0', '40');
    train.leave!();
    flush();
    expect(fake.toasts).toEqual(['Couldn’t save on this device.']);
    expect($('#saved').textContent).toBe('');
  });
});

describe('long lists of alternatives', () => {
  test('show the closest eight first, and the rest on request', async () => {
    await setUp();
    const card = all('.entry').find((c) => c.querySelector('h3')!.textContent === 'Bench press')!;
    card.querySelector<HTMLElement>('[data-a="open"]')!.click();
    flush();
    const select = card.querySelector('select')!;
    const values = () => [...select.options].map((o) => o.value);
    expect(values().length).toBe(10); // planned, eight closest, "Show all"
    expect(values().at(-1)).toBe('all');
    select.value = 'all';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    flush();
    expect(values()).toContain('push-ups');
    expect(values()).not.toContain('all');
    expect(card.querySelector('h3')!.textContent).toBe('Bench press'); // nothing was picked
  });
});

describe('limits in Train', () => {
  test('"This hurt" marks the exercise at once; Undo puts back what it was', async () => {
    await setUp((d) => {
      d.exercises['hack-squat']!.feels = 'works';
    });
    more(0, 'hurt');
    expect(data().exercises['hack-squat']!.feels).toBe('hurts');
    expect($('.entry[data-e="0"] .warn').textContent).toContain(
      'Avoid: you’ve marked it as hurting',
    );
    click('.entry[data-e="0"] [data-a="unhurt"]');
    expect(data().exercises['hack-squat']!.feels).toBe('works');
    expect(document.querySelector('.entry[data-e="0"] .warn')).toBeNull();
  });
  test('limits mark the card and leave exercises to avoid out of the alternatives', async () => {
    await setUp((d) => {
      d.limits = [{ on: { joint: 'knee' }, level: 'careful', note: 'after warming up' }];
    });
    expect($('.entry[data-e="0"] .warn').textContent).toBe(
      'Careful: strain on the knee (after warming up)',
    );
    expect($('#x-0').textContent).toContain('Smith machine squat · careful');
    view!.hide();
    fake.ctx.update((d) => {
      d.limits![0]!.level = 'avoid';
    });
    await comeBack();
    expect($('#x-0').textContent).not.toContain('Smith machine squat'); // strains the knee most: left out
    expect($('#x-0').textContent).toContain('Leg press · careful'); // moderately: there to try
  });
});

describe('what the server prepared', () => {
  const warning = () => document.querySelector('.entry[data-e="0"] .warn')?.textContent;
  const asked = () => server.asked.filter((p) => p.startsWith('/v1/workouts')).length;

  test('is asked for with today’s date, and not again until the workout is finished', async () => {
    await setUp();
    expect(server.asked).toEqual([`/v1/workouts?date=${today()}`]);
    type('#w-0-0', '40');
    train.leave!();
    await answered(flush);
    expect(asked()).toBe(1);
    click('#finish');
    await answered(flush);
    expect(asked()).toBe(2);
  });

  test('without a connection everything is there that was there last time', async () => {
    await setUp((d) => {
      d.sessions[old.id] = old;
      d.limits = [{ on: { joint: 'knee' }, level: 'careful', note: '' }];
    });
    view!.hide();
    server.answer = () => 'offline';
    train = create(fake.ctx, server.latest); // the app is started again
    view = screen(train, () => ({ params: params() }));
    await comeBack();
    expect(pressed()).toEqual(['Hinge focus']);
    click('.prog[data-p="squat-focus"]');
    expect($('.entry[data-e="0"] .last').textContent).toContain('30 kg × 8');
    expect(warning()).toBe('Careful: strain on the knee');
    expect($('#x-0').textContent).toContain('Smith machine squat');
    // Two workouts in a row: up next follows, and both are saved here.
    type('#r-0-0', '8');
    click('#finish');
    expect($('#fnext').textContent).toBe('Up next: Hinge focus');
    click('.prog[data-p="hinge-focus"]');
    type('#r-0-0', '8');
    click('#finish');
    expect($('#fnext').textContent).toBe('Up next: Strength and carries');
    expect(sessionsOn(data(), today(), 'hinge-focus')).toHaveLength(1);
  });

  test('never an answer on this phone, and no connection: the programs are there all the same', async () => {
    fake = fakeContext(exampleData());
    server = fakeLatest(() => 'offline');
    view?.hide();
    setParams({});
    train = create(fake.ctx, server.latest);
    view = screen(train, () => ({ params: params() }));
    await comeBack();
    expect(all('.prog')).toHaveLength(3);
    expect(all('.entry h3').map((h) => h.textContent)).toContain('Hack squat');
    expect($('.entry .last').textContent).toBe('Last time shows when there’s a connection');
    type('#r-0-0', '8');
    train.leave!();
    expect(sessionsOn(data(), today(), 'squat-focus')).toHaveLength(1);
  });

  test('an answer that comes while you’re typing changes what’s around it, not the text', async () => {
    let answer = () => {};
    await setUp();
    view!.hide();
    fake.ctx.update((d) => {
      d.sessions[old.id] = old;
    });
    server.wait = new Promise((r) => {
      answer = r;
    });
    view!.show();
    await settle();
    const field = fieldAt('#w-0-0');
    field.focus();
    type('#w-0-0', '17,');
    expect($('.entry[data-e="0"] .last').textContent).toBe('No earlier sessions logged');
    answer();
    await answered(flush);
    expect($('.entry[data-e="0"] .last').textContent).toContain('30 kg × 8');
    expect(fieldAt('#w-0-0')).toBe(field);
    expect([field.value, document.activeElement === field]).toEqual(['17,', true]);
  });

  test('an old workout of a program that’s no longer in use can be looked at, but not done again', async () => {
    await setUp((d) => {
      d.sessions[old.id] = { ...old, finished: 1 };
      d.programs['squat-focus']!.archived = true;
    });
    setParams({ program: 'squat-focus', date: old.date });
    await settle();
    openEntry(0);
    expect(line(0, 0)).toBe('30 kg × 8');
    expect($('.entry .tgt').textContent).toBe('');
    expect(document.querySelector('#again')).toBeNull();
  });
});

describe('set by set', () => {
  function tap(what: 'w' | 'r', step: '+' | '-'): void {
    const stepper = $(`[id^="${what}-"]`).closest('.stepper')!;
    stepper.querySelector<HTMLElement>(`[data-step="${step}"]`)!.click();
    flush();
  }
  const label = () => $('#next').textContent;
  const openName = () => $('.entry.open h3')?.textContent;
  const sets = (e = 0) => sessionsOn(data(), today(), 'squat-focus')[0]!.entries[e]!.sets;
  const timer = () => $('#rstop [role="timer"]')?.textContent;
  beforeEach(() =>
    setUp((d) => {
      d.sessions[old.id] = { ...old, program: 'another' };
    }),
  );
  afterEach(() => {
    if ($('#rstop')) click('#rstop'); // the rest is the timer's own, and would go on
  });

  test('one exercise is open, with plus and minus for the set being done', () => {
    expect(all('.entry.open')).toHaveLength(1);
    expect([openName(), label()]).toEqual(['Hack squat', 'Set 1 done']);
    expect(all('.stepper')).toHaveLength(2);
    expect([line(0, 1), line(0, 3)]).toEqual(['30 kg × 8', '30 kg × 8']);
    click('.entry[data-e="1"] [data-a="open"]');
    expect(openName()).toBe('Bench press');
    expect(all('.entry.open')).toHaveLength(1);
    click('.entry[data-e="1"] [data-a="open"]');
    expect(all('.entry.open')).toHaveLength(0);
  });

  test('if it’s right, one tap logs the set, starts the rest and goes on to the next', () => {
    click('#next');
    train.leave!();
    flush();
    expect(sets()[0]).toEqual({ w: 30, r: 8 });
    expect([line(0, 0), label()]).toEqual(['30 kg × 8', 'Set 2 done']);
    expect(timer()).toBe('2:00');
    expect($('#tdone').textContent).toBe('0 of 6 done');
  });

  test('plus and minus start from what’s shown; the set stays until it’s done', () => {
    tap('w', '+');
    tap('w', '+');
    tap('r', '-');
    flush();
    expect([fieldAt('#w-0-0').value, fieldAt('#r-0-0').value]).toEqual(['40', '7']); // 5 kg a tap
    expect(label()).toBe('Set 1 done');
    expect(line(0, 1)).toBe('40 kg × 8'); // the next ones follow
    train.leave!(); // saved already, also if the app is closed now
    expect(sets()[0]).toEqual({ w: 40, r: 7 });
    click('#next');
    expect(label()).toBe('Set 2 done');
  });

  test('a set can be tapped and corrected, without another rest', () => {
    click('#next');
    click('#rstop');
    click('.entry[data-e="0"] [data-s="0"]');
    expect(label()).toBe('Done');
    tap('r', '+');
    flush();
    expect(label()).toBe('Done');
    click('#next');
    expect([line(0, 0), label()]).toEqual(['30 kg × 9', 'Set 2 done']);
    expect($('#rstop')).toBeNull();
  });

  test('after the last set comes the next exercise, and at the end Finish', () => {
    for (let i = 0; i < 4; i++) click('#next');
    expect(label()).toBe('Next exercise');
    train.leave!();
    flush();
    expect($('#tdone').textContent).toBe('1 of 6 done');
    click('#next');
    expect(openName()).toBe('Bench press');
    expect($('.entry[data-e="0"] .short').textContent).toBe('✓ 30 kg × 8 / 8 / 8 / 8');
    for (let i = 2; i < 6; i++) more(i, 'skip');
    openEntry(1);
    for (let i = 0; i < 3; i++) click('#next');
    expect(label()).toBe('Finish');
    click('#next');
    expect($('#finished')).not.toBeNull();
    expect(sets(1)).toEqual(Array.from({ length: 3 }, () => ({ w: null, r: 8 })));
  });

  test('how much a tap changes the weight can be chosen, and is remembered', () => {
    more(0, 'more');
    const select = () => $<HTMLSelectElement>('[data-a="step"]');
    if (!select()) click('.entry[data-e="0"] [data-a="more"]');
    expect(select().value).toBe('5');
    select().value = '1.25';
    select().dispatchEvent(new Event('change', { bubbles: true }));
    flush();
    expect(data().exercises['hack-squat']!.step).toBe(1.25);
    tap('w', '+');
    flush();
    expect(fieldAt('#w-0-0').value).toBe('31,25');
  });

  test('the program and the date are behind Change, which closes when one is chosen', () => {
    const shown = () => !$<HTMLElement>('#choose').hidden;
    expect(shown()).toBe(false);
    click('#change');
    expect(shown()).toBe(true);
    click('.prog[data-p="hinge-focus"]');
    expect([shown(), $('.thead h2').textContent]).toEqual([false, 'Hinge focus']);
  });
});
