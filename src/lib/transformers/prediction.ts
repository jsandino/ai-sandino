// The numbers behind the Prediction page
// (docs/briefs/transformers/prediction.md), from the guide's Part IX
// (src/content/transformers/10-part-9-output-processing.md). They are
// computed, so they stay consistent; the unit tests check them against the
// guide's printed values.

import { E, X } from './text-to-vectors';

const round2 = (v: number) => Math.round(v * 100) / 100 + 0;

/** RMSNorm with γ = 1 (Part VII). */
const rmsNorm = (v: number[]) => {
  const rms = Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length);
  return v.map((x) => x / rms);
};

/** §36: the last position's vector after the final norm, as if the blocks
 *  had left page 01's X unchanged; rounded to two decimals, as the guide
 *  does before multiplying. */
export const Z_LAST = rmsNorm(X[X.length - 1]).map(round2);

/** §36: the unembedding, tied to the embedding: U = Eᵀ (d_model × V). */
export const U = E[0].map((_, d) => E.map((row) => row[d]));

/** §36: one logit per vocabulary token, z · U. */
export const LOGITS = U[0].map((_, v) =>
  Z_LAST.reduce((s, z, d) => s + z * U[d][v], 0),
);

/** §37: four candidates after "the cat sat on the". */
export const CANDIDATES = [
  { token: 'mat', logit: 2.0 },
  { token: 'floor', logit: 1.0 },
  { token: 'rug', logit: 0.5 },
  { token: 'moon', logit: -1.0 },
];
export const EXPS = CANDIDATES.map((c) => Math.exp(c.logit));
export const EXP_SUM = EXPS.reduce((s, v) => s + v, 0);
export const PROBS = EXPS.map((e) => e / EXP_SUM);

/** §38: the training penalty for the right token, −ln p. */
export const penalty = (p: number) => -Math.log(p);

/** A number as the page prints it, with a true minus sign. */
export const fmt = (v: number, d: number) =>
  (Math.round(v * 10 ** d) / 10 ** d + 0).toFixed(d).replace('-', '−');
