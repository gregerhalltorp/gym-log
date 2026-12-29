// A result as a page to read: would you do this? Pure; scripts/generate.ts writes the files.

import { nice } from '@trana/core/format';
import { limitLabel } from '@trana/core/limits';
import { muscleLoads, plannedWork } from '@trana/core/muscle-load';
import {
  describeChanges,
  PROFILES,
  programMinutes,
  repsText,
  restText,
  warmupMinutes,
  wholeMinutes,
} from '@trana/core/programs';
import type { Data } from '@trana/core/types';
import type { Attempt, ChangeAttempt, Result } from '../src/generate';
import type { TestChange, TestRequest } from './requests';

/** The model's text goes into tables and lists: keep it on one line and in its cell. */
const cell = (s: string) => s.replace(/\s+/g, ' ').replace(/\|/g, '/').trim();
const list = (items: readonly string[], none: string) =>
  items.length ? items.map((i) => `- ${cell(i)}`).join('\n') : none;

function asked({ request: r, limits = [] }: TestRequest): string {
  return list(
    [
      `${r.days} days, ${r.minutes} minutes, ${r.purpose ? `for ${PROFILES[r.purpose.activity].name} (${r.purpose.phase === 'build' ? 'building up' : 'competing'})` : `goal: ${r.goal}`}, split: ${nice(r.split)}, level ${r.level}`,
      `Equipment: ${r.equipment === 'gym' ? 'full gym' : r.equipment.map(nice).join(', ') || 'none'}`,
      ...(r.focus.length ? [`Focus: ${r.focus.map(nice).join(', ')}`] : []),
      ...limits.map(
        (l) =>
          `${l.level === 'avoid' ? 'Avoid' : 'Careful'}: ${limitLabel(l.on).toLowerCase()}${l.note ? ` (${l.note})` : ''}`,
      ),
      ...(r.wishes ? [`“${r.wishes}”`] : []),
    ],
    '',
  );
}

export function reportPage(
  n: number,
  test: TestRequest,
  data: Data,
  result: Result,
  model: string,
): string {
  const { answer, report } = result.attempts[result.attempts.length - 1]!;
  const first = result.attempts[0]!;
  const bank = data.exercises;
  const out = [
    `# ${n}. ${test.name}`,
    `Model: ${model}. ${usable(result)}`,
    `**Look for:** ${test.tests}`,
    '## Asked for',
    asked(test),
  ];
  if (answer) {
    const { purpose } = test.request;
    out.push(
      '## The answer',
      cell(answer.summary),
      ...(purpose ? [`**From the app:** ${PROFILES[purpose.activity].advice}`] : []),
      '**Couldn’t meet:**',
      list(answer.missing, 'Nothing.'),
    );
    for (const p of answer.programs) {
      const rows = p.slots.map((s, i) => {
        const x = bank[s.exercise];
        return `| ${x?.name ?? `${cell(s.exercise)} (not in the bank)`} | ${s.sets} × ${x ? repsText(s, x) : `${s.from}–${s.to}`} | ${restText(s.rest, bank[p.slots[i + 1]?.exercise ?? ''])} | ${cell(s.why)} |`;
      });
      out.push(
        `### ${cell(p.name)} (about ${programMinutes(bank, p.slots) + warmupMinutes(test.request.minutes)} min with warm-up)`,
        ['| Exercise | Sets | Rest | Why |', '|---|---|---|---|', ...rows].join('\n'),
      );
    }
    const loads = muscleLoads(
      data,
      plannedWork(
        data,
        answer.programs.flatMap((p) => p.slots),
      ),
    );
    out.push(
      '## Hard sets in the week',
      loads.muscles.map((m) => `${nice(m.muscle)} ${m.score.toFixed(1)}`).join(', ') || 'None.',
    );
  }
  out.push(
    '## Checks',
    '**Errors:**',
    list(report.errors, 'None.'),
    '**Warnings:**',
    list(report.warnings, 'None.'),
  );
  if (result.attempts.length > 1)
    out.push('**Wrong the first time:**', list(first.report.errors, ''));
  return `${out.join('\n\n')}\n`;
}

const usable = (r: Result<Attempt<unknown>>) =>
  `**${r.ok ? 'Usable' : 'Not usable'}**${r.ok && r.attempts.length > 1 ? ', on the second try' : ''}.`;

export function changePage(
  key: string,
  test: TestChange,
  data: Data,
  result: Result<ChangeAttempt>,
  model: string,
): string {
  const { answer, report, after } = result.attempts[result.attempts.length - 1]!;
  const before = data.programs[test.request.program]!;
  const { minutes, equipment } = test.request;
  const out = [
    `# ${key}. ${test.name}`,
    `Model: ${model}. ${usable(result)}`,
    `**Look for:** ${test.tests}`,
    '## Asked for',
    list(
      [
        `Program: ${before.name}`,
        `“${test.request.wish}”`,
        ...(minutes ? [`At most ${minutes} minutes`] : []),
        ...(equipment === 'gym' ? [] : [`Equipment: ${equipment.map(nice).join(', ')}`]),
        ...(test.limits ?? []).map(
          (l) => `${l.level === 'avoid' ? 'Avoid' : 'Careful'}: ${limitLabel(l.on).toLowerCase()}`,
        ),
      ],
      '',
    ),
  ];
  if (answer && after) {
    out.push(
      '## The answer',
      cell(answer.summary),
      '**Changes:**',
      list(
        describeChanges(data, before, after, answer).map((c) =>
          c.why ? `**${c.text}.** ${c.why}` : `**${c.text}**`,
        ),
        'None.',
      ),
      '**Couldn’t do:**',
      list(answer.missing, 'Nothing.'),
    );
    const same = new Map(before.slots.map((s) => [s.id, JSON.stringify(s)]));
    out.push(
      `### ${cell(after.name)} afterwards (about ${wholeMinutes(data, after)} min with warm-up, ${wholeMinutes(data, before)} before)`,
      [
        '| Exercise | Sets | Rest | |',
        '|---|---|---|---|',
        ...after.slots.map(
          (s) =>
            `| ${data.exercises[s.exercise]?.name ?? cell(s.exercise)} | ${s.sets} × ${s.reps} | ${s.rest} | ${same.get(s.id) === JSON.stringify(s) ? '' : same.has(s.id) ? 'changed' : 'new'} |`,
        ),
      ].join('\n'),
    );
  }
  out.push(
    '## Checks',
    '**Errors:**',
    list(report.errors, 'None.'),
    '**Warnings:**',
    list(report.warnings, 'None.'),
  );
  if (result.attempts.length > 1)
    out.push('**Wrong the first time:**', list(result.attempts[0]!.report.errors, ''));
  return `${out.join('\n\n')}\n`;
}

export interface Row {
  n: number;
  name: string;
  file: string;
  result: Result<Attempt<unknown>>;
  seconds: number /** Written by the model, thinking included. */;
  tokens: number;
}

export function overviewPage(model: string, rows: readonly Row[]): string {
  const line = ({ n, name, file, result, seconds, tokens }: Row) => {
    const last = result.attempts[result.attempts.length - 1]!.report;
    return `| [${n}. ${name}](${file}) | ${result.ok ? 'yes' : '**no**'} | ${result.attempts.length} | ${last.errors.length} | ${last.warnings.length} | ${seconds} | ${tokens} |`;
  };
  return `# Test requests with ${model}\n\nWritten by \`bun run generate\`. All requests are made up.\n\n| Request | Usable | Tries | Errors | Warnings | Seconds | Tokens written |\n|---|---|---|---|---|---|---|\n${rows.map(line).join('\n')}\n`;
}
