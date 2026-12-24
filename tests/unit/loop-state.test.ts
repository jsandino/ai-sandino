// The Stage 2 loop's run state (scripts/loop-state.mjs): the checklist is
// built from a brief's acceptance criteria, and the driver decides what
// happens next from its status lines (docs/development.md#loop-run-state).
import { describe, expect, it } from 'vitest';
import {
  buildChecklist,
  criteria,
  describeDenial,
  gateHits,
  isReady,
  logLine,
  next,
  parseChecklist,
  uncheckedCriteria,
} from '../../scripts/loop-state.mjs';

const BRIEF = `# Brief — Example

- **Status:** Ready

## Acceptance criteria

- [ ] The page exists at \`/example\`.
      → check: \`make test-e2e\`
- [ ] The graph shows the hub and six nodes, and
      the six edges between them. → check: \`make test-e2e\`

## Notes

- [ ] Not a criterion: it's in another section.
`;

const RUN = {
  run: 'example-20261221-0900',
  briefPath: 'docs/briefs/example.md',
  branch: 'loop/example-20261221-0900',
  base: 'abc1234',
};

describe('isReady', () => {
  it('accepts a Ready brief and rejects Draft and Done', () => {
    expect(isReady(BRIEF)).toBe(true);
    expect(isReady(BRIEF.replace('Ready', 'Draft'))).toBe(false);
    expect(isReady(BRIEF.replace('Ready', 'Done'))).toBe(false);
  });
});

describe('criteria', () => {
  it('joins each criterion onto one line and stops at the next section', () => {
    expect(criteria(BRIEF)).toEqual([
      'The page exists at `/example`. → check: `make test-e2e`',
      'The graph shows the hub and six nodes, and the six edges between them. → check: `make test-e2e`',
    ]);
  });

  it('returns nothing when the brief has no acceptance criteria', () => {
    expect(criteria('# Brief\n\n## Purpose\n\nText.\n')).toEqual([]);
  });

  it('skips prose before, between and after the criteria', () => {
    const brief = [
      '## Acceptance criteria',
      '',
      'Each criterion names its check.',
      '',
      '- [ ] First. → check: `make lint`',
      '',
      'Then the build:',
      '',
      '- [ ] Second. → check: `make build`',
      '',
      'That is all.',
      '',
    ].join('\n');
    expect(criteria(brief)).toEqual([
      'First. → check: `make lint`',
      'Second. → check: `make build`',
    ]);
  });

  it('does not join an indented line after prose onto the previous criterion', () => {
    const brief = [
      '## Acceptance criteria',
      '',
      '- [ ] First. → check: `make lint`',
      'A note:',
      '    indented, but not part of the criterion',
      '',
    ].join('\n');
    expect(criteria(brief)).toEqual(['First. → check: `make lint`']);
  });
});

describe('buildChecklist and parseChecklist', () => {
  it('numbers every criterion as a todo item that parses back word for word', () => {
    const checklist = buildChecklist(BRIEF, RUN);
    expect(checklist).toContain('- Run: example-20261221-0900');
    expect(checklist).toContain(
      '- Branch: loop/example-20261221-0900 (from main at abc1234)',
    );
    const items = parseChecklist(checklist);
    expect(items.map((i) => i.text)).toEqual(criteria(BRIEF));
    expect(items.map((i) => [i.n, i.status, i.attempts, i.ticked])).toEqual([
      [1, 'todo', 0, false],
      [2, 'todo', 0, false],
    ]);
  });
});

describe('next', () => {
  const checklist = buildChecklist(BRIEF, RUN);
  const first = '- [ ] 1.';
  const done1 = checklist
    .replace(first, '- [x] 1.')
    .replace('status: todo', 'status: done');

  it('picks the first item that is not done', () => {
    expect(next(checklist)).toBe('next 1');
    expect(next(done1)).toBe('next 2');
  });

  it('reports done when every item is done', () => {
    expect(next(done1.replace('status: todo', 'status: done'))).toBe('done');
  });

  it('stops on a blocked item, even when an earlier one is still todo', () => {
    const blocked2 = checklist.replace(
      /(2\.[^\n]*\n {2}- status: )todo/,
      '$1blocked',
    );
    expect(next(blocked2)).toBe('blocked 2');
  });
});

describe('describeDenial', () => {
  it('shortens a long command to 200 characters', () => {
    const d = describeDenial({
      tool_name: 'Bash',
      tool_input: { command: 'x'.repeat(300) },
    });
    expect(d).toBe(`Bash: ${'x'.repeat(200)}`);
  });
});

describe('logLine', () => {
  it('keeps the fields the run log needs from the result event', () => {
    const line = JSON.parse(
      logLine(
        JSON.stringify({
          type: 'result',
          total_cost_usd: 0.0023,
          num_turns: 4,
          is_error: false,
          subtype: 'success',
          permission_denials: [{ tool_name: 'Bash' }],
          result: 'x'.repeat(600),
        }),
        { iteration: 3, item: 2, commit: 'def5678' },
      ),
    );
    expect(line).toMatchObject({
      iteration: 3,
      item: 2,
      total_cost_usd: 0.0023,
      num_turns: 4,
      is_error: false,
      subtype: 'success',
      permission_denials: 1,
      commit: 'def5678',
    });
    expect(line.result).toHaveLength(500);
  });

  it('records what each denied call tried, so a denial can be diagnosed from the log', () => {
    const line = JSON.parse(
      logLine(
        JSON.stringify({
          type: 'result',
          permission_denials: [
            {
              tool_name: 'Bash',
              tool_input: { command: 'make lint && cat x' },
            },
            { tool_name: 'Edit', tool_input: { file_path: 'lefthook.yml' } },
          ],
        }),
        { iteration: 1, item: 1, commit: '' },
      ),
    );
    expect(line.permission_denials).toBe(2);
    expect(line.denied).toEqual([
      'Bash: make lint && cat x',
      'Edit: lefthook.yml',
    ]);
  });

  it('reads the last result event in a stream, not the last line', () => {
    const stream = [
      { type: 'system', subtype: 'init' },
      { type: 'assistant', message: {} },
      { type: 'result', subtype: 'success', num_turns: 1, result: 'first' },
      { type: 'assistant', message: {} },
      { type: 'result', subtype: 'success', num_turns: 5, result: 'last' },
      { type: 'system', subtype: 'task_notification' },
    ]
      .map((e) => JSON.stringify(e))
      .join('\n');
    const line = JSON.parse(
      logLine(stream, { iteration: 1, item: 1, commit: '' }),
    );
    expect(line).toMatchObject({ num_turns: 5, result: 'last' });
  });

  it('records an error result by its errors, which replace result', () => {
    const line = JSON.parse(
      logLine(
        JSON.stringify({
          type: 'result',
          subtype: 'error_max_budget_usd',
          is_error: true,
          errors: ['budget exceeded', 'stopped'],
        }),
        { iteration: 1, item: 1, commit: '' },
      ),
    );
    expect(line).toMatchObject({
      is_error: true,
      subtype: 'error_max_budget_usd',
      result: 'budget exceeded; stopped',
    });
  });

  it('records a stream with no result event as an error, not a crash', () => {
    const stream = [
      JSON.stringify({ type: 'system', subtype: 'init' }),
      JSON.stringify({ type: 'assistant', message: {} }),
    ].join('\n');
    const line = JSON.parse(
      logLine(stream, { iteration: 1, item: 1, commit: '' }),
    );
    expect(line).toMatchObject({ is_error: true, subtype: 'no_result_line' });
  });

  it('records output that is not JSON as an error, not a crash', () => {
    const line = JSON.parse(
      logLine('Killed', { iteration: 1, item: 1, commit: '' }),
    );
    expect(line).toMatchObject({
      is_error: true,
      subtype: 'unparseable_output',
      result: 'Killed',
    });
  });
});

describe('gateHits', () => {
  it('finds gate files, and files inside gate folders', () => {
    expect(
      gateHits([
        'lefthook.yml',
        'vitest.config.ts',
        'playwright.config.ts',
        'lighthouserc.json',
        '.claude/settings.json',
        '.claude/settings.local.json',
        '.github/workflows/ci.yml',
        'tools/check.mjs',
      ]),
    ).toHaveLength(8);
  });

  it('sees through ./ prefixes, doubled slashes and a bare folder name', () => {
    expect(
      gateHits([
        './lefthook.yml',
        'tools//x.mjs',
        './.claude/a.json',
        '.github',
      ]),
    ).toEqual([
      './lefthook.yml',
      'tools//x.mjs',
      './.claude/a.json',
      '.github',
    ]);
  });

  it('ignores look-alikes and ordinary paths', () => {
    expect(
      gateHits([
        'src/lib/harness/hub-graph.ts',
        'tools-x/a.ts',
        'my-lefthook.yml',
        'docs/lefthook.yml',
        'src/.claude/x',
        '.claudeignore',
        'lefthook.yml.bak',
      ]),
    ).toEqual([]);
  });

  it('finds nothing in empty or blank input', () => {
    expect(gateHits([])).toEqual([]);
    expect(gateHits(['', '  '])).toEqual([]);
  });
});

describe('uncheckedCriteria', () => {
  it('passes a brief whose every criterion has a check', () => {
    expect(uncheckedCriteria(BRIEF)).toEqual([]);
  });

  it('lists, from 1, the criteria with no check, such as human review only', () => {
    const brief = BRIEF.replace(
      'the six edges between them. → check: `make test-e2e`',
      'the six edges between them. → human review',
    );
    expect(uncheckedCriteria(brief)).toEqual([2]);
  });

  it('ignores a Human review section after the criteria', () => {
    expect(
      uncheckedCriteria(`${BRIEF}\n## Human review\n\n- [ ] The wording.\n`),
    ).toEqual([]);
  });
});
