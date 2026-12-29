// Try program generation on the made-up requests and write a report for each.
//
//   bun run generate                  all requests for new programs
//   bun run generate 9 15             some of them
//   bun run generate changes          all changes to existing programs
//   bun run generate c1 c5            some of those
//   bun run generate 1 --model opus   with another model (default: sonnet)
//   bun run generate 1 --effort low   thinking less or more: low, medium, high, xhigh, max
//   bun run generate 9 --show         only print the question, ask nobody
//
// Needs Claude Code, logged in. Reports: scripts/reports/<model>/, or <model>-<effort>/.

import fs from 'node:fs';
import { newData } from '@trana/core/catalogue';
import { exampleData } from '@trana/core/testing';
import { type Ask, type Attempt, changeProgram, generate, type Result } from '../src/generate';
import { claudeCode, EFFORTS, type Effort } from './claude-code';
import { changePage, overviewPage, type Row, reportPage } from './report';
import { CHANGES, numbered, REQUESTS } from './requests';

/** How many to ask at the same time. */
const AT_ONCE = 3;

export interface Options {
  numbers: number[];
  changes: number[];
  model: string;
  effort?: Effort;
  show: boolean;
}

export function readOptions(args: readonly string[]): Options {
  const out: Options = { numbers: [], changes: [], model: 'sonnet', show: false };
  const left = [...args];
  for (let a = left.shift(); a !== undefined; a = left.shift()) {
    /** What an option like --model is followed by. */
    const value = left[0] ?? '';
    const effort = EFFORTS.find((e) => e === value);
    const n = Number(a);
    const c = Number(/^c(\d+)$/.exec(a)?.[1]);
    if (a === '--show') out.show = true;
    else if (a === '--model' && /^[\w.-]+$/.test(value)) {
      out.model = value;
      left.shift();
    } else if (a === '--effort' && effort) {
      out.effort = effort;
      left.shift();
    } else if (a === 'changes') out.changes = CHANGES.map((_, k) => k + 1);
    else if (CHANGES[c - 1]) out.changes.push(c);
    else if (Number.isInteger(n) && REQUESTS[n - 1]) out.numbers.push(n);
    else
      throw new Error(
        `Don't understand "${a}". Use numbers 1–${REQUESTS.length}, changes, c1–c${CHANGES.length}, --model <name>, --effort <${EFFORTS.join('|')}> or --show.`,
      );
  }
  if (!out.numbers.length && !out.changes.length) out.numbers = REQUESTS.map((_, i) => i + 1);
  return out;
}

interface Task {
  key: string;
  name: string;
  run: (ask: Ask, model: string) => Promise<{ page: string; result: Result<Attempt<unknown>> }>;
}

const newPrograms = (n: number): Task => {
  const test = numbered(REQUESTS, n);
  const data = { ...newData(), limits: test.limits ?? [] };
  return {
    key: String(n),
    name: test.name,
    run: async (ask, model) => {
      const result = await generate(data, test.request, ask);
      return { result, page: reportPage(n, test, data, result, model) };
    },
  };
};
const aChange = (n: number): Task => {
  const test = numbered(CHANGES, n);
  const data = { ...exampleData(), limits: test.limits ?? [] };
  const key = `c${n}`;
  return {
    key,
    name: test.name,
    run: async (ask, model) => {
      const result = await changeProgram(data, test.request, ask);
      return { result, page: changePage(key, test, data, result, model) };
    },
  };
};

async function run({ numbers, changes, model, effort, show }: Options): Promise<void> {
  const label = effort ? `${model}-${effort}` : model;
  const dir = `${import.meta.dir}/reports/${label}`;
  const rows: Row[] = [];
  const queue = [...numbers.map(newPrograms), ...changes.map(aChange)];
  let written = 0;
  let failed = false;
  const work = async () => {
    for (let task = queue.shift(); task; task = queue.shift()) {
      const { key, name } = task;
      const started = Date.now();
      let tokens = 0;
      const ask: Ask = show
        ? async (q) => {
            throw new Error(`${q.system}\n\n${'='.repeat(80)}\n\n${q.message}`);
          }
        : claudeCode(model, effort, (u) => {
            tokens += u.output;
          });
      try {
        const { page, result } = await task.run(ask, label);
        const seconds = Math.round((Date.now() - started) / 1000);
        const file = `${key.padStart(2, '0')}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(`${dir}/${file}`, page);
        written++;
        if (!key.startsWith('c'))
          rows.push({ n: Number(key), name, file, result, seconds, tokens });
        const { errors, warnings } = result.last.report;
        console.log(
          `${key}. ${name}: ${result.ok ? 'usable' : 'NOT usable'}, ${result.attempts.length} ${result.attempts.length > 1 ? 'tries' : 'try'}, ${errors.length} errors, ${warnings.length} warnings (${seconds} s, ${tokens} tokens)`,
        );
      } catch (e) {
        if (show) {
          console.log((e as Error).message);
          continue;
        }
        failed = true;
        console.error(`${key}. ${name}: ${(e as Error).message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: show ? 1 : AT_ONCE }, work));
  // The overview is for a full run of the new programs.
  if (rows.length === REQUESTS.length)
    fs.writeFileSync(
      `${dir}/README.md`,
      overviewPage(
        label,
        rows.sort((a, b) => a.n - b.n),
      ),
    );
  if (written) console.log(`Reports: scripts/reports/${label}/`);
  if (failed) process.exitCode = 1;
}

if (import.meta.main) {
  let options: Options | undefined;
  try {
    options = readOptions(process.argv.slice(2));
  } catch (e) {
    console.error((e as Error).message);
    process.exitCode = 1;
  }
  if (options) await run(options);
}
