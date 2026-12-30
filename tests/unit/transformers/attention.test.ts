// The numbers on the Attention page against the guide's Part III
// (src/content/transformers/04-part-3-scaled-dot-product-attention.md),
// and section 04's illustrative scores against the brief
// (docs/briefs/transformers/attention.md).

import { expect, test } from 'vitest';
import {
  A,
  AV,
  EXP0,
  EXP0_SUM,
  Q,
  S,
  SCALED,
  UNSCALED_FACTOR,
  illustrativeWeights,
  softmax,
} from '@/lib/transformers/attention';

test('§11: Q = X · W_Q matches the guide', () => {
  expect(Q).toEqual([
    [0.5, 0.4, 0.3],
    [0.9, 0.2, 0.6],
    [0.8, 0.1, 0.5],
  ]);
});

test('§12: QKᵀ matches the guide', () => {
  expect(S).toEqual([
    [0.39, 0.53, 0.42],
    [0.68, 0.81, 0.52],
    [0.58, 0.69, 0.41],
  ]);
});

test('§13: QKᵀ / √3 matches the guide', () => {
  expect(SCALED).toEqual([
    [0.225, 0.306, 0.242],
    [0.393, 0.468, 0.3],
    [0.335, 0.398, 0.237],
  ]);
});

test('§14: row 0 exponentials, their sum, and A', () => {
  expect(EXP0).toEqual([1.253, 1.358, 1.274]);
  expect(EXP0_SUM).toBe(3.885);
  expect(A).toEqual([
    [0.322, 0.35, 0.328],
    [0.334, 0.361, 0.305],
    [0.336, 0.359, 0.305],
  ]);
});

test('§15: with one-hot V, A · V is A', () => {
  expect(AV).toEqual(A);
});

test('softmax rows sum to 1', () => {
  const w = softmax([0.2, -1, 3]);
  expect(w.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 12);
});

test('§13, illustrative: scaled scores spread, unscaled ones collapse', () => {
  expect(UNSCALED_FACTOR).toBe(8);
  expect(illustrativeWeights(1)).toEqual([0.25, 0.68, 0.07]);
  expect(illustrativeWeights(UNSCALED_FACTOR)).toEqual([0, 1, 0]);
});
