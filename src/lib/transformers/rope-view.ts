// Geometry for §9's RoPE drawing (src/components/transformers/text-to-vectors/Rope.astro),
// shared by the server render and the animation
// (src/scripts/transformers/rope.ts). A frame is the drawing with q turned
// by `turnQ` degrees and k by `turnK`: the vector tips and labels, the arc
// between them, how far apart they are and their score.

import { dot, k, q, rotate } from './text-to-vectors';

export const C = 150; // centre of the 300 × 300 drawing
const U = 40; // px per unit
const ARC = 30; // radius of the arc between the vectors, px
const LABEL = 1.22; // labels sit this far out along their vector

const angleOf = ([x, y]: number[]) => (Math.atan2(y, x) * 180) / Math.PI;
const point = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return { x: C + r * Math.cos(a), y: C - r * Math.sin(a) };
};
const tip = ([x, y]: number[], scale = 1) => ({
  x: C + x * U * scale,
  y: C - y * U * scale + (scale === 1 ? 0 : 4),
});

/** How far k starts ahead of q, anticlockwise, in degrees (about 37°). */
export const START = angleOf(k) - angleOf(q);

/** Round to two decimals, without −0. */
export const round2 = (v: number) => Math.round(v * 100) / 100 + 0;

export function ropeFrame(turnQ: number, turnK: number) {
  const qv = rotate(q, turnQ);
  const kv = rotate(k, turnK);
  const from = angleOf(q) + turnQ;
  const gap = ((((angleOf(k) + turnK - from) % 360) + 360) % 360) as number;
  const a = point(from, ARC);
  const b = point(from + gap, ARC);
  return {
    r: Math.hypot(...q) * U,
    q: { tip: tip(qv), label: tip(qv, LABEL) },
    k: { tip: tip(kv), label: tip(kv, LABEL) },
    arc: `M${C} ${C} L${a.x.toFixed(1)} ${a.y.toFixed(1)} A${ARC} ${ARC} 0 ${gap > 180 ? 1 : 0} 0 ${b.x.toFixed(1)} ${b.y.toFixed(1)} Z`,
    arcLabel: point(from + gap / 2, ARC + 16),
    gap,
    score: round2(dot(qv, kv)),
  };
}

/** The unturned q and k, drawn dashed. */
export const originals = [
  { name: 'q', tip: tip(q), label: tip(q, LABEL) },
  { name: 'k', tip: tip(k), label: tip(k, LABEL) },
];
