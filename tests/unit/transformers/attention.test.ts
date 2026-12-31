// The numbers on the Attention page against the guide's Part III
// (src/content/transformers/04-part-3-scaled-dot-product-attention.md),
// and section 04's illustrative scores against the brief
// (docs/briefs/transformers/attention.md).

import { expect, test } from 'vitest';
import {
  A,
  A_MASKED,
  AV,
  EXP0,
  EXP0_SUM,
  MASK,
  MASKED,
  Q,
  Q_HEAD1,
  Q_HEAD2,
  S,
  SCALED,
  SQRT_DK,
  illustrativeWeights,
  scalingTable,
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

test('§13, illustrative: raw scores collapse, divided by √64 they spread', () => {
  expect(SQRT_DK).toBe(8);
  expect(illustrativeWeights(1)).toEqual([0, 1, 0]);
  expect(illustrativeWeights(SQRT_DK)).toEqual([0.25, 0.68, 0.07]);
});

test('§13 tables: score → e^score → e^score ÷ sum, in both cases', () => {
  const raw = scalingTable(1);
  expect(raw.rows.map((r) => [r.score, r.exp, r.weightText])).toEqual([
    ['4.00', '54.60', '0.0003'],
    ['12.00', '162,755', '0.9997'],
    ['−6.40', '0.0017', '< 0.0001'],
  ]);
  expect(raw.sum).toBe('162,809');
  const divided = scalingTable(SQRT_DK);
  expect(divided.rows.map((r) => [r.score, r.exp, r.weightText])).toEqual([
    ['0.50', '1.65', '0.25'],
    ['1.50', '4.48', '0.68'],
    ['−0.80', '0.45', '0.07'],
  ]);
  expect(divided.sum).toBe('6.58');
});

test('§18: the 2-head Q splits into column pairs', () => {
  expect(Q_HEAD1).toEqual([
    [0.5, 0.4],
    [0.9, 0.2],
    [0.8, 0.1],
  ]);
  expect(Q_HEAD2).toEqual([
    [0.3, 0.1],
    [0.6, 0.7],
    [0.5, 0.2],
  ]);
});

test('§23: the mask hides the future, and the weights match the guide', () => {
  expect(MASK.map((r) => r.map((v) => (v === 0 ? 0 : 'x')))).toEqual([
    [0, 'x', 'x'],
    [0, 0, 'x'],
    [0, 0, 0],
  ]);
  expect(MASKED[1]).toEqual([0.393, 0.468, -Infinity]);
  expect(A_MASKED).toEqual([
    [1, 0, 0],
    [0.481, 0.519, 0],
    [0.336, 0.359, 0.305],
  ]);
  // Row 1 keeps its proportions: the ratio of its first two weights.
  expect((A[1][0] / A[1][1]).toFixed(2)).toBe(
    (A_MASKED[1][0] / A_MASKED[1][1]).toFixed(2),
  );
});
