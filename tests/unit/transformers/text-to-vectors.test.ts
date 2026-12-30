// The numbers on "From text to vectors" against the guide's Part II
// (src/content/transformers/03-part-2-input-processing.md).

import { expect, test } from 'vitest';
import { START, ropeFrame } from '@/lib/transformers/rope-view';
import {
  E,
  PE,
  X,
  Xin,
  ids,
  pe,
  peGrid,
  ropePairs,
  rotate,
  tokens,
} from '@/lib/transformers/text-to-vectors';

test('§4: "The cat sat" gives IDs 791, 8415, 7731', () => {
  expect(tokens.map((t) => t.id)).toEqual([791, 8415, 7731]);
  expect(tokens.map((t) => t.text).join('')).toBe('The cat sat');
});

test('§5: X is rows 2, 4 and 1 of E', () => {
  expect(E).toHaveLength(6);
  expect(ids).toEqual([2, 4, 1]);
  expect(X).toEqual([
    [0.3, 0.4, 0.1, 0.2],
    [0.4, 0.2, 0.1, 0.5],
    [0.5, 0.1, 0.2, 0.3],
  ]);
});

test('§7: PE for d_model = 4 matches the guide to two decimals', () => {
  expect(PE).toEqual([
    [0, 1, 0, 1],
    [0.84, 0.54, 0.01, 1],
    [0.91, -0.42, 0.02, 1],
  ]);
});

test('X + PE adds the shown values', () => {
  expect(Xin).toEqual([
    [0.3, 1.4, 0.1, 1.2],
    [1.24, 0.74, 0.11, 1.5],
    [1.41, -0.32, 0.22, 1.3],
  ]);
});

test('the PE grid uses sin for even and cos for odd dimensions', () => {
  const g = peGrid(100, 64);
  expect(g).toHaveLength(100);
  expect(g[0]).toHaveLength(64);
  expect(g[0][0]).toBe(0);
  expect(g[0][1]).toBe(1);
  expect(g[5][2]).toBeCloseTo(pe(5, 2, 64));
});

test('§9: 90° turns are exact', () => {
  expect(rotate([2, 1], 90)).toEqual([-1, 2]);
  expect(rotate([1, 2], 180)).toEqual([-1, -2]);
  expect(rotate([1, 2], 270)).toEqual([2, -1]);
});

test('§9: the score is −3 at positions 1 & 2 and at 2 & 3', () => {
  expect(ropePairs).toEqual([
    { m: 1, n: 2, q: [-1, 2], k: [-1, -2], score: -3 },
    { m: 2, n: 3, q: [-2, -1], k: [2, -1], score: -3 },
  ]);
});

test('RoPE: turning q and k together keeps the gap and the −3 score', () => {
  const start = ropeFrame(90, 180);
  expect(start.score).toBe(-3);
  for (const extra of [10, 45, 90, 200]) {
    const f = ropeFrame(90 + extra, 180 + extra);
    expect(f.score).toBe(-3);
    expect(f.gap).toBeCloseTo(start.gap, 9);
  }
  expect(Math.round(start.gap)).toBe(127);
  expect(Math.round(START)).toBe(37);
});
