// The numbers on the Feed-forward page against the guide's Part VI
// (src/content/transformers/07-part-6-feed-forward-network.md), §26.

import { expect, test } from 'vitest';
import {
  LINEAR_ROWS,
  ROWS,
  SLOPE,
  num,
  pair,
} from '@/lib/transformers/feed-forward';

test('§26: the hidden values before and after ReLU match the guide', () => {
  expect(ROWS.map((r) => pair(r.hidden))).toEqual([
    '(−2, 2)',
    '(−1, 1)',
    '(1, −1)',
    '(2, −2)',
  ]);
  expect(ROWS.map((r) => pair(r.active))).toEqual([
    '(0, 2)',
    '(0, 1)',
    '(1, 0)',
    '(2, 0)',
  ]);
});

test('§26: the output is |x| on every row', () => {
  expect(ROWS.map((r) => r.output)).toEqual([2, 1, 1, 2]);
  ROWS.forEach((r) => expect(r.output).toBe(Math.abs(r.x)));
  expect(num(-1)).toBe('−1');
});

test('the same weights without ReLU cancel: slope 0, every output 0', () => {
  expect(SLOPE).toBe(0);
  expect(LINEAR_ROWS.map((r) => pair(r.hidden))).toEqual(
    ROWS.map((r) => pair(r.hidden)),
  );
  expect(LINEAR_ROWS.map((r) => r.output + 0)).toEqual([0, 0, 0, 0]);
});
