// The numbers on the Prediction page against the guide's Part IX
// (src/content/transformers/10-part-9-output-processing.md).

import { expect, test } from 'vitest';
import {
  EXP_SUM,
  EXPS,
  LOGITS,
  PROBS,
  U,
  Z_LAST,
  fmt,
  penalty,
} from '@/lib/transformers/prediction';

test('§36: z, the last row of Z, matches the guide', () => {
  expect(Z_LAST).toEqual([1.6, 0.32, 0.64, 0.96]);
});

test('§36: U is the embedding matrix transposed, 4 × 6', () => {
  expect(U.length).toBe(4);
  expect(U[0]).toEqual([0.1, 0.5, 0.3, 0.2, 0.4, 0.1]);
});

test('§36: the logits match the guide’s last row of Z · U', () => {
  expect(LOGITS.map((v) => fmt(v, 2))).toEqual([
    '0.80',
    '1.25',
    '0.86',
    '0.77',
    '1.25',
    '0.70',
  ]);
});

test('§37: the softmax table matches the guide', () => {
  expect(EXPS.map((v) => fmt(v, 2))).toEqual(['7.39', '2.72', '1.65', '0.37']);
  expect(fmt(EXP_SUM, 2)).toBe('12.12');
  expect(PROBS.map((v) => fmt(v, 2))).toEqual(['0.61', '0.22', '0.14', '0.03']);
});

test('§38: the training penalties match the guide', () => {
  expect(fmt(penalty(PROBS[0]), 2)).toBe('0.50');
  expect(fmt(penalty(PROBS[3]), 1)).toBe('3.5');
});
