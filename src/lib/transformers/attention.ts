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

/** §13, illustrative (approved): scaled scores, and unscaled at d_k = 64. */
export const ILLUSTRATIVE = [0.5, 1.5, -0.8];
export const UNSCALED_FACTOR = 8; // √64, the guide's spread at d_k = 64
export const illustrativeWeights = (factor: number) =>
  softmax(ILLUSTRATIVE.map((v) => v * factor)).map(round(2));
