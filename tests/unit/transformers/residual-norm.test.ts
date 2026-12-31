// The numbers on the Residual & norm page against the guide's Part VII
// (src/content/transformers/08-part-7-residual-connections-and-normalization.md).

import { expect, test } from 'vitest';
import {
  GRADIENT,
  LN,
  RMS,
  fmt,
  layerNorm,
} from '@/lib/transformers/residual-norm';

test('§29: the gradient toy matches the guide at 1, 10, 50 and 100 layers', () => {
  expect(GRADIENT.map((g) => g.withoutExp)).toEqual([-2, -20, -100, -200]);
  expect(GRADIENT.map((g) => fmt(g.with, 3))).toEqual([
    '1.010',
    '1.105',
    '1.645',
    '2.705',
  ]);
});

test('§30: LayerNorm of (2, −1, 0, 5) matches the guide, stage by stage', () => {
  expect(LN.mu).toBe(1.5);
  expect(LN.centred).toEqual([0.5, -2.5, -1.5, 3.5]);
  expect(LN.variance).toBe(5.25);
  expect(fmt(LN.sd, 3)).toBe('2.291');
  expect(LN.out.map((v) => fmt(v, 3))).toEqual([
    '0.218',
    '−1.091',
    '−0.655',
    '1.528',
  ]);
});

test('§30: the result has mean 0 and variance 1, and ignores the scale', () => {
  const mean = LN.out.reduce((s, v) => s + v, 0) / 4;
  expect(mean).toBeCloseTo(0, 12);
  expect(LN.out.reduce((s, v) => s + v * v, 0) / 4).toBeCloseTo(1, 12);
  const scaled = layerNorm([200, -100, 0, 500]).out;
  scaled.forEach((v, i) => expect(v).toBeCloseTo(LN.out[i], 12));
});

test('§31: RMSNorm of the same vector matches the guide', () => {
  expect(fmt(RMS.rms, 3)).toBe('2.739');
  expect(RMS.out.map((v) => fmt(v, 3))).toEqual([
    '0.730',
    '−0.365',
    '0.000',
    '1.826',
  ]);
});
