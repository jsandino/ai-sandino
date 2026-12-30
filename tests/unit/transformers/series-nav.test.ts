// The series strip and pager (src/lib/transformers/series.ts), and the
// stepper's model (src/lib/transformers/stepper.ts).

import { expect, test } from 'vitest';
import { explainers, type Explainer } from '@/data/transformers';
import { pager, strip } from '@/lib/transformers/series';
import { stateAt } from '@/lib/transformers/stepper';

const list = (done: string[]): Explainer[] =>
  explainers.map((e) => ({
    ...e,
    status: done.includes(e.slug) ? 'complete' : 'coming-soon',
  }));

test('the current page is drawn complete and has no link or tooltip', () => {
  const [first] = strip('text-to-vectors', list([]));
  expect(first).toEqual({
    slug: 'text-to-vectors',
    num: '01',
    label: '01 From text to vectors',
    complete: true,
    current: true,
  });
});

test('a complete page links; a coming-soon page says so and does not', () => {
  const steps = strip('text-to-vectors', list(['attention']));
  expect(steps[1]).toMatchObject({
    href: '/transformers/attention',
    tip: 'Attention',
    complete: true,
  });
  expect(steps[2]).toMatchObject({
    label: '03 Residual & norm, coming soon',
    tip: 'Residual & norm · soon',
    complete: false,
  });
  expect(steps[2].href).toBeUndefined();
});

test('the pager skips coming-soon pages', () => {
  const l = list(['text-to-vectors', 'feed-forward']);
  expect(pager('text-to-vectors', l)).toEqual({
    next: { title: 'Feed-forward', href: '/transformers/feed-forward' },
  });
  expect(pager('feed-forward', l)).toEqual({
    prev: {
      title: 'From text to vectors',
      href: '/transformers/text-to-vectors',
    },
  });
  expect(pager('attention', list([]))).toEqual({});
});

test('a stepper shows what earlier steps revealed and hides later ones', () => {
  const steps = [
    { caption: 'a', lit: ['.x'] },
    { caption: 'b', show: ['.r0'], lit: ['.r0'] },
    { caption: 'c', show: ['.r1'] },
  ];
  expect(stateAt(steps, 0)).toEqual({
    lit: ['.x'],
    shown: [],
    hidden: ['.r0', '.r1'],
  });
  expect(stateAt(steps, 2)).toEqual({
    lit: [],
    shown: ['.r0', '.r1'],
    hidden: [],
  });
});
