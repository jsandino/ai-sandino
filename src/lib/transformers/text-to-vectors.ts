// The numbers behind the "From text to vectors" page, all from the guide's
// Part II (src/content/transformers/03-part-2-input-processing.md) or
// computed from its formulas. Unit tests check them against the guide.

/** §4's worked example: "The cat sat" through a small BPE tokenizer. */
export const tokens = [
  { text: 'The', id: 791 },
  { text: ' cat', id: 8415 },
  { text: ' sat', id: 7731 },
];

/** §5's made-up embedding matrix: V = 6, d_model = 4. */
export const E = [
  [0.1, 0.2, 0.3, 0.4],
  [0.5, 0.1, 0.2, 0.3],
  [0.3, 0.4, 0.1, 0.2],
  [0.2, 0.3, 0.4, 0.1],
  [0.4, 0.2, 0.1, 0.5],
  [0.1, 0.5, 0.3, 0.2],
];

/** §5's input sequence of token IDs. */
export const ids = [2, 4, 1];

/** X: the rows of E for each ID, in order. */
export const X = ids.map((t) => E[t]);

const round2 = (v: number) => Math.round(v * 100) / 100;

/** §7's sinusoidal encoding, PE(pos, 2i) = sin, PE(pos, 2i+1) = cos. */
export function pe(pos: number, dim: number, dModel: number): number {
  const i = Math.floor(dim / 2);
  const angle = pos / 10000 ** ((2 * i) / dModel);
  return dim % 2 === 0 ? Math.sin(angle) : Math.cos(angle);
}

/** §7's concrete numbers: d_model = 4, positions 0–2, to two decimals. */
export const PE = [0, 1, 2].map((pos) =>
  [0, 1, 2, 3].map((d) => round2(pe(pos, d, 4))),
);

/** X + PE, from the two-decimal values shown on the page. */
export const Xin = X.map((row, r) => row.map((v, c) => round2(v + PE[r][c])));

/** PE as a grid for `positions` × `dims`, values in [-1, 1]. */
export function peGrid(positions: number, dims: number): number[][] {
  return Array.from({ length: positions }, (_, pos) =>
    Array.from({ length: dims }, (_, d) => pe(pos, d, dims)),
  );
}

// §9's example: θ = 90° per position.
type V2 = [number, number];
export const q: V2 = [2, 1];
export const k: V2 = [1, 2];
export const THETA = 90; // degrees per position

/** Turn a 2D vector anticlockwise by `deg` degrees (rounded, so 90° steps stay exact). */
export function rotate([x, y]: V2, deg: number): V2 {
  const a = (deg * Math.PI) / 180;
  const c = Math.round(Math.cos(a) * 1e9) / 1e9;
  const s = Math.round(Math.sin(a) * 1e9) / 1e9;
  return [x * c - y * s, x * s + y * c].map((v) => v + 0) as V2;
}

export const dot = (a: V2, b: V2) => a[0] * b[0] + a[1] * b[1];

/** The query at position m and the key at position n, rotated, and their score. */
export function ropePair(m: number, n: number) {
  const qm = rotate(q, m * THETA);
  const kn = rotate(k, n * THETA);
  return { m, n, q: qm, k: kn, score: dot(qm, kn) };
}

/** The two placements in the guide: positions 1 & 2, then 2 & 3. */
export const ropePairs = [ropePair(1, 2), ropePair(2, 3)];
