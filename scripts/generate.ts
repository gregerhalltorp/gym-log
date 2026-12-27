// Try program generation on the made-up requests and write a report for each.
//
//   bun run generate                  all requests
//   bun run generate 9 15             some of them
//   bun run generate 1 --model opus   with another model (default: sonnet)
//   bun run generate 9 --show         only print the question, ask nobody
//
// Needs Claude Code, logged in. Reports: scripts/reports/<model>/.

import fs from 'node:fs';
import { generate, type Question } from '@features/generate';
import { newData } from '@shared/catalogue';
import { claudeCode } from './claude-code';
import { overviewPage, reportPage, type Row } from './report';
import { REQUESTS } from './requests';

/** How many to ask at the same time. */
const AT_ONCE = 3;

export interface Options { numbers: number[]; model: string; show: boolean }

export function readOptions(args: readonly string[]): Options {
  const out: Options = { numbers: [], model: 'sonnet', show: false };
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!, n = Number(a);
    if (a === '--show') out.show = true;
    else if (a === '--model' && /^[\w.-]+$/.test(args[i + 1] ?? '')) out.model = args[++i]!;
    else if (Number.isInteger(n) && REQUESTS[n - 1]) out.numbers.push(n);
    else throw new Error(`Don't understand "${a}". Use numbers 1–${REQUESTS.length}, --model <name> or --show.`);
  }
  if (!out.numbers.length) out.numbers = REQUESTS.map((_, i) => i + 1);
  return out;
}

async function run({ numbers, model, show }: Options): Promise<void> {
  const dir = `${import.meta.dir}/reports/${model}`, rows: Row[] = [], failed: string[] = [], queue = [...numbers];
  const ask = show ? async (q: Question) => { throw new Error(`${q.system}\n\n${'='.repeat(80)}\n\n${q.message}`); } : claudeCode(model);
  const work = async () => {
    for (let n = queue.shift(); n; n = queue.shift()) {
      const test = REQUESTS[n - 1]!, data = { ...newData(), limits: test.limits ?? [] }, started = Date.now();
      try {
        const result = await generate(data, test.request, ask);
        const file = `${String(n).padStart(2, '0')}-${test.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(`${dir}/${file}`, reportPage(n, test, data, result, model));
        rows.push({ n, name: test.name, file, result });
        const { errors, warnings } = result.attempts[result.attempts.length - 1]!.report;
        console.log(`${n}. ${test.name}: ${result.ok ? 'usable' : 'NOT usable'}, ${result.attempts.length} ${result.attempts.length > 1 ? 'tries' : 'try'}, ${errors.length} errors, ${warnings.length} warnings (${Math.round((Date.now() - started) / 1000)} s)`);
      } catch (e) {
        if (show) { console.log((e as Error).message); continue; }
        failed.push(`${n}. ${test.name}: ${(e as Error).message}`);
        console.error(failed[failed.length - 1]);
      }
    }
  };
  await Promise.all(Array.from({ length: show ? 1 : AT_ONCE }, work));
  if (numbers.length === REQUESTS.length && rows.length === REQUESTS.length) fs.writeFileSync(`${dir}/README.md`, overviewPage(model, rows.sort((a, b) => a.n - b.n)));
  if (rows.length) console.log(`Reports: scripts/reports/${model}/`);
  if (failed.length) process.exitCode = 1;
}

if (import.meta.main) {
  let options: Options | undefined;
  try { options = readOptions(process.argv.slice(2)); } catch (e) { console.error((e as Error).message); process.exitCode = 1; }
  if (options) await run(options);
}
