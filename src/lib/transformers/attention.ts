// The numbers behind the Attention page (docs/briefs/transformers/attention.md),
// from the guide's worked example in Part III
// (src/content/transformers/04-part-3-scaled-dot-product-attention.md):
// n = 3 tokens, d_model = 4, d_k = 3. They are computed from the guide's
// matrices, so they stay consistent; the unit tests check every shown value
// against the guide's printed one. Section 04's scores are illustrative.

import { X } from './text-to-vectors';

type M = number[][];

const matmul = (a: M, b: M): M =>
  a.map((row) =>
    b[0].map((_, j) => row.reduce((s, v, k) => s + v * b[k][j], 0)),
  );
const transpose = (a: M): M => a[0].map((_, j) => a.map((row) => row[j]));
const round = (d: number) => (v: number) =>
  Math.round(v * 10 ** d) / 10 ** d + 0;
const roundM = (a: M, d: number): M => a.map((row) => row.map(round(d)));

/** Softmax of one row of scores. */
export function softmax(row: number[]): number[] {
  const e = row.map(Math.exp);
  const sum = e.reduce((s, v) => s + v, 0);
  return e.map((v) => v / sum);
}

export { X };
export const D_K = 3;

/** §11: the query projection, 4 × 3. */
export const WQ: M = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 1],
];

/** §11: keys and values, given rather than projected; V is one-hot. */
export const K: M = [
  [0.4, 0.1, 0.5],
  [0.7, 0.3, 0.2],
  [0.2, 0.5, 0.4],
];
export const V: M = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

const q = matmul(X, WQ);
const s = matmul(q, transpose(K));
const scaled = s.map((row) => row.map((v) => v / Math.sqrt(D_K)));
const a = scaled.map(softmax);

/** Q = X · W_Q (§11), to two decimals. */
export const Q = roundM(q, 2);
/** Kᵀ, as it is drawn next to Q. */
export const KT = transpose(K);
/** QKᵀ (§12), to two decimals. */
export const S = roundM(s, 2);
/** QKᵀ / √d_k (§13), to three decimals. */
export const SCALED = roundM(scaled, 3);
/** Row 0's exponentials and their sum (§14), to three decimals. */
export const EXP0 = scaled[0].map(Math.exp).map(round(3));
export const EXP0_SUM = round(3)(
  scaled[0].map(Math.exp).reduce((x, y) => x + y),
);
/** A = softmax(QKᵀ / √d_k) (§14), to three decimals. */
export const A = roundM(a, 3);
/** A · V (§15): with one-hot V, the same as A. */
export const AV = roundM(matmul(a, V), 3);

/** §13, illustrative (approved): one query's raw dot products with three
 *  keys at d_k = 64, where scores spread about √64 = 8. */
export const RAW_SCORES = [4, 12, -6.4];
export const SQRT_DK = 8; // √64
/** Softmax weights of the raw scores divided by `divisor`, to 2 decimals. */
export const illustrativeWeights = (divisor: number) =>
  softmax(RAW_SCORES.map((v) => v / divisor)).map(round(2));

/** A number as the scaling table prints it: big ones with separators,
 *  tiny ones to one significant digit, the rest to two decimals. */
export function fmtExp(v: number): string {
  if (v >= 1000) return Math.round(v).toLocaleString('en');
  if (v < 0.01) return v.toPrecision(2);
  return v.toFixed(2);
}
/** A weight: two decimals, or enough digits to show it isn't 0 or 1. */
export function fmtWeight(v: number): string {
  if (v < 0.0001) return '< 0.0001';
  if (v < 0.01) return v.toPrecision(1);
  if (v > 0.99) return v.toFixed(4);
  return v.toFixed(2);
}
export const sign = (v: number) =>
  v < 0 ? `−${(-v).toFixed(2)}` : v.toFixed(2);

/** §13's comparison, one table per case: the raw scores divided by
 *  `divisor` (1 = not divided), then each key's e^score and weight
 *  (e^score ÷ the sum), and the sum. */
export function scalingTable(divisor: number) {
  const scores = RAW_SCORES.map((v) => v / divisor);
  const exps = scores.map(Math.exp);
  const sum = exps.reduce((a, b) => a + b, 0);
  return {
    rows: scores.map((sc, i) => ({
      score: sign(sc),
      exp: fmtExp(exps[i]),
      weight: exps[i] / sum,
      weightText: fmtWeight(exps[i] / sum),
    })),
    sum: fmtExp(sum),
  };
}

/** §18: the guide's 2-head example, n = 3, d_model = 4, d_k = 2. The guide
 *  supposes this Q rather than projecting it. Columns 0–1 are head 1's
 *  queries, columns 2–3 head 2's. */
export const Q_HEADS: M = [
  [0.5, 0.4, 0.3, 0.1],
  [0.9, 0.2, 0.6, 0.7],
  [0.8, 0.1, 0.5, 0.2],
];
export const Q_HEAD1 = Q_HEADS.map((r) => r.slice(0, 2));
export const Q_HEAD2 = Q_HEADS.map((r) => r.slice(2, 4));

/** §23: the causal mask, 0 on and below the diagonal, −∞ above it. */
export const MASK: M = [0, 1, 2].map((i) =>
  [0, 1, 2].map((j) => (j <= i ? 0 : -Infinity)),
);
const maskedScaled = scaled.map((row, i) => row.map((v, j) => v + MASK[i][j]));
/** The scaled scores with the mask added, to three decimals (−∞ stays). */
export const MASKED = maskedScaled.map((row) =>
  row.map((v) => (Number.isFinite(v) ? round(3)(v) : v)),
);
/** §23: softmax over the masked scores, to three decimals. */
export const A_MASKED = roundM(maskedScaled.map(softmax), 3);
/** Row 1's masked exponentials, their sum and weights, unrounded. */
export const MASKED_ROW1 = (() => {
  const exps = maskedScaled[1].map(Math.exp);
  const sum = exps.reduce((a, b) => a + b, 0);
  return {
    scores: maskedScaled[1],
    exps,
    sum,
    weights: exps.map((e) => e / sum),
  };
})();
