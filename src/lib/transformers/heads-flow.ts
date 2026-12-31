// Geometry for §07's flow diagram (src/components/transformers/attention/Heads.astro):
// X funnels into two head lanes (each with its own W_Q, W_K, W_V, then its
// Q, K, V, then attention and a 3 × 2 output), the outputs are joined, and
// W_O projects them to the output. Every matrix is a grid of cells drawn to
// scale (n = 3, d_model = 4, h = 2, d_k = 2). A wide layout runs left to
// right; a phone layout runs top to bottom. `step` is the stepper stage
// (1–5) at which each part appears.

export type Role = 'input' | 'transform' | 'mix' | 'output';
export type Block = {
  x: number;
  y: number;
  rows: number;
  cols: number;
  role: Role;
  label: string;
  step: number;
  /** Draw a divider before this column (the concatenation's two heads). */
  split?: number;
};
export type Box = {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  step: number;
};
export type Arrow = { d: string; step: number };
export type Layout = {
  /** The viewBox: drawing space can start below 0 to crop empty bands. */
  top: number;
  width: number;
  height: number;
  blocks: Block[];
  boxes: Box[];
  arrows: Arrow[];
};

export const CELL = 12;
const W = (cols: number) => cols * CELL;
const H = (rows: number) => rows * CELL;
const curve = (x1: number, y1: number, x2: number, y2: number, h: boolean) =>
  h
    ? `M${x1} ${y1} C${(x1 + x2) / 2} ${y1} ${(x1 + x2) / 2} ${y2} ${x2} ${y2}`
    : `M${x1} ${y1} C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`;

/** The three projection matrices, or the three projected matrices, of a
 *  lane, side by side from `x`. */
function trio(
  x: number,
  y: number,
  rows: number,
  names: string[],
  step: number,
): Block[] {
  return names.map((label, k) => ({
    x: x + k * (W(2) + 8),
    y,
    rows,
    cols: 2,
    role: 'transform' as const,
    label,
    step,
  }));
}
const TRIO_W = 3 * W(2) + 2 * 8;
const PROJ = ['W_Q', 'W_K', 'W_V'];
const QKV = ['Q', 'K', 'V'];

function wideLayout(): Layout {
  const mid = 200;
  const lanes = [100, 300];
  const blocks: Block[] = [
    {
      x: 20,
      y: mid - H(3) / 2,
      rows: 3,
      cols: 4,
      role: 'input',
      label: 'X 3 × 4',
      step: 1,
    },
  ];
  const boxes: Box[] = [];
  const arrows: Arrow[] = [];
  lanes.forEach((y, i) => {
    blocks.push(...trio(150, y - H(4) / 2, 4, PROJ, 2));
    blocks.push(...trio(300, y - H(3) / 2, 3, QKV, 2));
    boxes.push({
      x: 432,
      y: y - 18,
      w: 124,
      h: 36,
      label: `head ${i + 1}: attention`,
      step: 3,
    });
    blocks.push({
      x: 600,
      y: y - H(3) / 2,
      rows: 3,
      cols: 2,
      role: 'transform',
      label: `head ${i + 1} 3 × 2`,
      step: 3,
    });
    arrows.push(
      { d: curve(20 + W(4) + 4, mid, 146, y, true), step: 2 },
      { d: `M${150 + TRIO_W + 4} ${y} L${296} ${y}`, step: 2 },
      { d: `M${300 + TRIO_W + 4} ${y} L${428} ${y}`, step: 3 },
      { d: `M${560} ${y} L${596} ${y}`, step: 3 },
      { d: curve(600 + W(2) + 4, y, 696, mid, true), step: 4 },
    );
  });
  blocks.push(
    {
      x: 700,
      y: mid - H(3) / 2,
      rows: 3,
      cols: 4,
      role: 'mix',
      label: 'concat 3 × 4',
      step: 4,
      split: 2,
    },
    {
      x: 800,
      y: mid - H(4) / 2,
      rows: 4,
      cols: 4,
      role: 'output',
      label: 'W_O 4 × 4',
      step: 5,
    },
    {
      x: 892,
      y: mid - H(3) / 2,
      rows: 3,
      cols: 4,
      role: 'output',
      label: 'output 3 × 4',
      step: 5,
    },
  );
  arrows.push(
    { d: `M${700 + W(4) + 4} ${mid} L${796} ${mid}`, step: 5 },
    { d: `M${800 + W(4) + 4} ${mid} L${888} ${mid}`, step: 5 },
  );
  return { top: 56, width: 960, height: 290, blocks, boxes, arrows };
}

function phoneLayout(): Layout {
  const mid = 170;
  const lanes = [90, 250];
  const blocks: Block[] = [
    {
      x: mid - W(4) / 2,
      y: 36,
      rows: 3,
      cols: 4,
      role: 'input',
      label: 'X 3 × 4',
      step: 1,
    },
  ];
  const boxes: Box[] = [];
  const arrows: Arrow[] = [];
  const xTop = 36 + H(3);
  lanes.forEach((cx, i) => {
    const left = cx - TRIO_W / 2;
    blocks.push(...trio(left, 140, 4, PROJ, 2));
    blocks.push(...trio(left, 248, 3, QKV, 2));
    boxes.push({
      x: cx - 62,
      y: 320,
      w: 124,
      h: 32,
      label: `head ${i + 1}: attention`,
      step: 3,
    });
    blocks.push({
      x: cx - W(2) / 2,
      y: 408,
      rows: 3,
      cols: 2,
      role: 'transform',
      label: `head ${i + 1} 3 × 2`,
      step: 3,
    });
    arrows.push(
      { d: curve(mid, xTop + 4, cx, 120, false), step: 2 },
      { d: `M${cx} ${140 + H(4) + 4} L${cx} ${228}`, step: 2 },
      { d: `M${cx} ${248 + H(3) + 4} L${cx} ${316}`, step: 3 },
      { d: `M${cx} ${356} L${cx} ${388}`, step: 3 },
      { d: curve(cx, 408 + H(3) + 4, mid, 504, false), step: 4 },
    );
  });
  blocks.push(
    {
      x: mid - W(4) / 2,
      y: 524,
      rows: 3,
      cols: 4,
      role: 'mix',
      label: 'concat 3 × 4',
      step: 4,
      split: 2,
    },
    {
      x: mid - W(4) / 2,
      y: 608,
      rows: 4,
      cols: 4,
      role: 'output',
      label: 'W_O 4 × 4',
      step: 5,
    },
    {
      x: mid - W(4) / 2,
      y: 704,
      rows: 3,
      cols: 4,
      role: 'output',
      label: 'output 3 × 4',
      step: 5,
    },
  );
  arrows.push(
    { d: `M${mid} ${524 + H(3) + 4} L${mid} ${588}`, step: 5 },
    { d: `M${mid} ${608 + H(4) + 4} L${mid} ${684}`, step: 5 },
  );
  return { top: 16, width: 340, height: 734, blocks, boxes, arrows };
}

export const wide = wideLayout();
export const phone = phoneLayout();
