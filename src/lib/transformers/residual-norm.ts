// The numbers behind the Residual & norm page
// (docs/briefs/transformers/residual-and-norm.md), from the guide's Part VII
// (src/content/transformers/08-part-7-residual-connections-and-normalization.md).
// They are computed, so they stay consistent; the unit tests check every
// shown value against the guide's printed one.

/** §29's toy: each layer scales the gradient by 0.01. */
export const FACTOR = 0.01;
export const DEPTHS = [1, 10, 50, 100];

/** The gradient left after `layers` layers, without and with shortcuts.
 *  Without, the exponent is exact (0.01ᴸ = 10⁻²ᴸ), since 10⁻²⁰⁰ is close
 *  to the smallest number a double can hold. */
export function gradientAt(layers: number) {
  return {
    layers,
    withoutExp: -2 * layers,
    with: (1 + FACTOR) ** layers,
  };
}
export const GRADIENT = DEPTHS.map(gradientAt);

/** §30's example vector. */
export const X = [2, -1, 0, 5];

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

/** LayerNorm with γ = 1, β = 0, worked in stages (ε left out: it doesn't
 *  change the decimals shown). */
export function layerNorm(x: number[]) {
  const mu = mean(x);
  const centred = x.map((v) => v - mu);
  const variance = mean(centred.map((v) => v * v));
  const sd = Math.sqrt(variance);
  return { mu, centred, variance, sd, out: centred.map((v) => v / sd) };
}

/** RMSNorm with γ = 1 (§31). */
export function rmsNorm(x: number[]) {
  const rms = Math.sqrt(mean(x.map((v) => v * v)));
  return { rms, out: x.map((v) => v / rms) };
}

export const LN = layerNorm(X);
export const RMS = rmsNorm(X);

/** A number as the page prints it, with a true minus sign. */
export const fmt = (v: number, d: number) =>
  (Math.round(v * 10 ** d) / 10 ** d + 0).toFixed(d).replace('-', '−');
