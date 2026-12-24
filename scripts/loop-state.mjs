#!/usr/bin/env node
//
// loop-state.mjs — the Stage 2 loop's run state (docs/development.md#loop-run-state).
// Called by scripts/loop.sh on the host:
//
//   loop-state.mjs ready <brief>            -> exit 0 if the brief's Status is Ready
//   loop-state.mjs unchecked <brief>        -> the numbers of criteria with no
//                                              `→ check:`; exit 1 if any
//   loop-state.mjs build <brief> <run> <branch> <base> [<from>]
//                                           -> the initial checklist, on stdout
//   loop-state.mjs items <checklist>        -> each item's text, one per line
//   loop-state.mjs next <checklist>         -> "next <n>", "done" or "blocked <n>"
//   loop-state.mjs logline <iteration> <item> <commit> < iteration.jsonl
//                                           -> one log.jsonl line from claude's
//                                              stream-json transcript
//   loop-state.mjs gate-paths               -> the gate paths, one per line
//   loop-state.mjs gate < paths             -> the gate paths among them; exit 1
//                                              if there are any (ADR 0028)
//
// The checklist is copied from the brief's Acceptance criteria word for
// word; iterations may change only an item's box, status, attempts and notes.

import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * Gate files and folders (a trailing `/` marks a folder): an iteration that
 * changes one stops the run (docs/decisions/0028-gate-path-check-every-iteration.md).
 * Keep in step with CLAUDE.md's Never list and .claude/settings.json.
 */
export const GATE_PATHS = [
  '.github/',
  '.claude/',
  'lefthook.yml',
  'lighthouserc.json',
  'tools/',
  'vitest.config.ts',
  'playwright.config.ts',
];

/** The paths that are, or are inside, a gate path. */
export function gateHits(paths) {
  return paths
    .map((p) => p.trim())
    .filter((p) => p !== '')
    .filter((p) => {
      const path = p.replace(/^(\.\/)+/, '').replace(/\/{2,}/g, '/');
      return GATE_PATHS.some((g) =>
        g.endsWith('/')
          ? path.startsWith(g) || path === g.slice(0, -1)
          : path === g,
      );
    });
}

/** True when the brief's header says `- **Status:** Ready`. */
export function isReady(brief) {
  return /^- \*\*Status:\*\* Ready\s*$/m.test(brief);
}

/**
 * The brief's acceptance criteria, each joined onto one line: a criterion is
 * a `- [ ]` line plus its indented continuation lines. Any other line in the
 * section (prose before, between or after the items) is skipped, and ends
 * the current criterion, so a later indented line can't join it.
 */
export function criteria(brief) {
  const section = brief.split(/^## Acceptance criteria\s*$/m)[1];
  if (section === undefined) return [];
  const body = section.split(/^## /m)[0];
  const items = [];
  let open = false;
  for (const line of body.split('\n')) {
    const start = line.match(/^- \[[ x]\] (.*)$/);
    if (start) {
      items.push(start[1].trim());
      open = true;
    } else if (open && /^\s+\S/.test(line)) {
      items[items.length - 1] += ` ${line.trim()}`;
    } else if (line.trim() !== '') open = false;
  }
  return items;
}

/**
 * The numbers (from 1) of the criteria with no `→ check:`: an agent can't
 * finish an item that only a person can verify (docs/README.md, briefs).
 */
export function uncheckedCriteria(brief) {
  return criteria(brief)
    .map((text, i) => (/→ check:/.test(text) ? 0 : i + 1))
    .filter((n) => n > 0);
}

/** The initial checklist for a run. */
export function buildChecklist(
  brief,
  { run, briefPath, branch, base, from = 'main' },
) {
  const title = briefPath.replace(/^.*\//, '').replace(/\.md$/, '');
  const lines = [
    `# Loop checklist: ${title}`,
    '',
    `- Run: ${run}`,
    `- Brief: ${briefPath}`,
    `- Branch: ${branch} (from ${from} at ${base})`,
    '',
  ];
  criteria(brief).forEach((text, i) => {
    lines.push(
      `- [ ] ${i + 1}. ${text}`,
      '  - status: todo',
      '  - attempts: 0',
      '  - notes:',
    );
  });
  return `${lines.join('\n')}\n`;
}

/** The checklist's items: number, text, box, status and attempts. */
export function parseChecklist(checklist) {
  const items = [];
  for (const line of checklist.split('\n')) {
    const item = line.match(/^- \[([ x])\] (\d+)\. (.*)$/);
    if (item) {
      items.push({
        n: Number(item[2]),
        text: item[3],
        ticked: item[1] === 'x',
        status: '',
        attempts: 0,
      });
      continue;
    }
    const current = items[items.length - 1];
    const status = line.match(/^ {2}- status: (\S+)/);
    const attempts = line.match(/^ {2}- attempts: (\d+)/);
    if (current && status) current.status = status[1];
    if (current && attempts) current.attempts = Number(attempts[1]);
  }
  return items;
}

/** What the driver does next: the first `todo` item, or why it stops. */
export function next(checklist) {
  const items = parseChecklist(checklist);
  const blocked = items.find((i) => i.status === 'blocked');
  if (blocked) return `blocked ${blocked.n}`;
  const todo = items.find((i) => i.status !== 'done');
  return todo ? `next ${todo.n}` : 'done';
}

/** A denied tool call, shortened for the log: "Bash: make lint && …". */
export function describeDenial({
  tool_name: tool = '?',
  tool_input: input = {},
}) {
  const detail = input.command ?? input.file_path ?? JSON.stringify(input);
  return `${tool}: ${String(detail).slice(0, 200)}`;
}

/**
 * The summary of a `claude -p --output-format stream-json` transcript: its
 * last `result` event. More events may follow it, so it isn't always the
 * last line (research/0025-claude-stream-json.md).
 */
export function resultEvent(raw) {
  let parsed = 0;
  let result;
  for (const line of raw.split('\n')) {
    if (line.trim() === '') continue;
    try {
      const event = JSON.parse(line);
      parsed += 1;
      if (event?.type === 'result') result = event;
    } catch {
      // not an event: a stray line in the transcript
    }
  }
  if (result) return result;
  return parsed
    ? { is_error: true, subtype: 'no_result_line', result: '' }
    : { is_error: true, subtype: 'unparseable_output', result: raw };
}

/** One log.jsonl line from an iteration's stream-json transcript. */
export function logLine(raw, { iteration, item, commit }) {
  const result = resultEvent(raw);
  return JSON.stringify({
    iteration,
    finished: new Date().toISOString(),
    item,
    total_cost_usd: result.total_cost_usd ?? 0,
    num_turns: result.num_turns ?? 0,
    is_error: result.is_error ?? true,
    subtype: result.subtype ?? '',
    permission_denials: (result.permission_denials ?? []).length,
    denied: (result.permission_denials ?? []).map(describeDenial),
    commit,
    // An error result carries `errors` in place of `result`.
    result: String(result.result ?? (result.errors ?? []).join('; ')).slice(
      0,
      500,
    ),
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, ...args] = process.argv.slice(2);
  const read = (path) => readFileSync(path, 'utf8');
  switch (cmd) {
    case 'ready':
      process.exit(isReady(read(args[0])) ? 0 : 1);
    // falls through: process.exit never returns
    case 'unchecked': {
      const ns = uncheckedCriteria(read(args[0]));
      if (ns.length) console.log(ns.join(' '));
      process.exit(ns.length ? 1 : 0);
    }
    // falls through: process.exit never returns
    case 'build':
      process.stdout.write(
        buildChecklist(read(args[0]), {
          briefPath: args[0],
          run: args[1],
          branch: args[2],
          base: args[3],
          from: args[4],
        }),
      );
      break;
    case 'items':
      for (const i of parseChecklist(read(args[0]))) console.log(i.text);
      break;
    case 'next':
      console.log(next(read(args[0])));
      break;
    case 'logline':
      console.log(
        logLine(readFileSync(0, 'utf8'), {
          iteration: Number(args[0]),
          item: Number(args[1]),
          commit: args[2],
        }),
      );
      break;
    case 'gate-paths':
      for (const g of GATE_PATHS) console.log(g);
      break;
    case 'gate': {
      const hits = gateHits(readFileSync(0, 'utf8').split('\n'));
      for (const h of hits) console.log(h);
      process.exit(hits.length ? 1 : 0);
    }
    // falls through: process.exit never returns
    default:
      console.error(`loop-state.mjs: unknown command '${cmd}'`);
      process.exit(2);
  }
}
