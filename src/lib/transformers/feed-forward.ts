// The numbers behind the Feed-forward page
// (docs/briefs/transformers/feed-forward.md), from the guide's Part VI
// (src/content/transformers/07-part-6-feed-forward-network.md): §26's toy
// network that learns |x| with ReLU and two hidden units. They are
// computed, so they stay consistent; the unit tests check them against the
// guide's table.

export const W1 = [1, -1];
export const W2 = [1, 1];
export const XS = [-2, -1, 1, 2];

export const relu = (v: number) => Math.max(0, v);

/** One input through the network, stage by stage. */
export function forward(x: number) {
  const hidden = W1.map((w) => x * w);
  const active = hidden.map(relu);
  const output = active.reduce((s, h, i) => s + h * W2[i], 0);
  return { x, hidden, active, output };
}
export const ROWS = XS.map(forward);

/** The same weights without the activation: one slope, a = W₁ · W₂ = 0,
 *  so the hidden values cancel and every output is 0. */
export function linear(x: number) {
  const hidden = W1.map((w) => x * w);
  const output = hidden.reduce((s, h, i) => s + h * W2[i], 0);
  return { x, hidden, output };
}
export const LINEAR_ROWS = XS.map(linear);
export const SLOPE = W1.reduce((s, w, i) => s + w * W2[i], 0);

/** A number as the page prints it, with a true minus sign. */
export const num = (v: number) => String(v + 0).replace('-', '−');
/** A pair as the page prints it: (−1, 1). */
export const pair = (v: number[]) => `(${v.map(num).join(', ')})`;
