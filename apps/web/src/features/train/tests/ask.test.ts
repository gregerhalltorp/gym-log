import { afterEach, expect, test } from 'bun:test';
import { today } from '@trana/core/format';
import { exampleData } from '@trana/core/testing';
import { snapshot } from 'solid-js';
import { fakeContext } from '../../../../test/fake-context';
import { fakeLatest } from '../../../../test/fake-latest';
import { fakeWorkouts } from '../../../../test/fake-workouts';
import { mount, setShown } from '../ask';
import { newSession } from '../session';

afterEach(() => setShown(false));

test('asks once after changes made on other screens, but not during a workout', async () => {
  const { ctx } = fakeContext(exampleData());
  const workouts = fakeWorkouts(exampleData());
  const server = fakeLatest(() => [200, workouts]);
  mount(ctx, server.latest, 5);
  const change = (name: string) => {
    ctx.update((d) => {
      d.programs['squat-focus']!.name = name;
    });
    return Bun.sleep(20);
  };
  void change('A');
  await change('B');
  expect(server.asked).toHaveLength(1);
  setShown(true); // Train asks for itself
  await change('C');
  setShown(false);
  ctx.update((d) => {
    const s = newSession(workouts, today(), 'squat-focus');
    s.entries[0]!.sets[0] = { w: 20, r: 8 };
    d.sessions[s.id] = s;
  });
  await change('D');
  expect(server.asked).toHaveLength(1);
  expect(Object.keys(snapshot(ctx.data()).sessions)).toHaveLength(1);
});
