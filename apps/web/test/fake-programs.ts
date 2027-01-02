// The server's programs, made up from the data of a fake context: what's changed there is in the
// phone's data at once, as when it has been fetched. The real rules are in
// apps/server/src/programs/programs.ts; test/programs.test.ts tries the two together.

import type { AppContext } from '@shared/context';
import type { Programs } from '@trana/api';
import { clone, programList, uniqueId } from '@trana/core/data';
import type { Program, Slot } from '@trana/core/types';
import { snapshot } from 'solid-js';

type Body = {
  programs: { name: string; slots: (Omit<Slot, 'id'> & { id: string | null })[]; order?: number }[];
  archiveOthers: boolean;
  archived: boolean;
  name: string;
  slots: (Omit<Slot, 'id'> & { id: string | null })[];
  version: number;
  wish?: string;
};

export function fakePrograms({ ctx }: { ctx: AppContext }) {
  const programs = () => clone(snapshot(ctx.data()).programs) as Record<string, Program>;
  /** Goes up when the program is changed, here or by a test. */
  const versions = new Map<string, { version: number; was: string }>();
  function version(p: Program): number {
    const was = JSON.stringify(p);
    const v = versions.get(p.id);
    if (v?.was === was) return v.version;
    const next = (v?.version ?? 0) + 1;
    versions.set(p.id, { version: next, was });
    return next;
  }
  const list = (): Programs => ({
    programs: programList({ programs: programs() }, { includeArchived: true }).map((p) => ({
      ...p,
      order: p.order ?? 0,
      version: version(p),
      logged: Object.values(ctx.data().sessions).some((s) => s.program === p.id),
      previous: p.previous ? { wish: p.previous.wish, at: p.previous.at } : null,
    })),
  });
  const withIds = (slots: Body['slots']): Slot[] => {
    let last = Math.max(0, ...slots.map((s) => Number(s.id?.slice(1) ?? 0)));
    return slots.map((s) => ({ ...s, id: s.id ?? `s${++last}` }));
  };
  const save = (p: Program): string[] => {
    ctx.update((d) => {
      d.programs[p.id] = p;
    });
    return [p.id];
  };

  /** For /v1/programs and what's under it; null for anything else. */
  return (path: string, body: unknown, method: string): [number, unknown] | null => {
    const url = new URL(path, 'https://x');
    const [, , what, id = '', part] = url.pathname.split('/');
    if (what !== 'programs') return null;
    if (method === 'GET') return [200, list()];
    const asked = body as Body;
    if (method === 'POST') {
      const made = asked.programs.map((n) => {
        const all = programs();
        const name = n.name.trim() || 'New program';
        const order = n.order ?? Math.max(-1, ...Object.values(all).map((p) => p.order ?? 0)) + 1;
        const fresh = { id: uniqueId(name, all), name, order, archived: false };
        save({ ...fresh, slots: withIds(n.slots) });
        return fresh.id;
      });
      if (asked.archiveOthers)
        for (const p of Object.values(programs()))
          if (!made.includes(p.id)) save({ ...p, archived: true });
      return [200, { programs: made }];
    }
    const p = programs()[id];
    if (!p) return [404, { error: 'not-found' }];
    const { previous, ...rest } = p;
    if (part === 'archived') save({ ...p, archived: asked.archived });
    else if (part === 'previous')
      save(
        url.searchParams.get('back') === 'true' && previous
          ? { ...rest, name: previous.name, slots: previous.slots }
          : rest,
      );
    else if (method === 'DELETE')
      ctx.update((d) => {
        delete d.programs[id];
      });
    else if (asked.version !== version(p)) return [409, { error: 'changed' }];
    else
      save({
        ...p,
        name: asked.name.trim() || 'New program',
        slots: withIds(asked.slots),
        ...(asked.wish === undefined
          ? {}
          : { previous: { name: p.name, slots: p.slots, wish: asked.wish, at: 1 } }),
      });
    return [200, { programs: [id] }];
  };
}
