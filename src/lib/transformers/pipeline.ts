// The hub's pipeline graph (docs/roadmap/phase-005.md, step 2): the five
// explainers as nodes on one line, from "text" to "next token", with the
// transformer block (02–04) framed. Two hand-placed layouts: wide runs left
// to right, phone top to bottom. Units are 1 per px at each layout's
// reference width, as in the harness graphs.

import { explainerHref, explainers, type Explainer } from '@/data/transformers';
export type Pt = { x: number; y: number };
type Anchor = 'start' | 'middle' | 'end';
type Mark = Pt & { anchor: Anchor };

export type Layout = {
  width: number;
  height: number;
  r: number; // node radius
  /** The line the data flows along, drawn behind the nodes. */
  line: { from: Pt; to: Pt };
  nodes: Record<string, Pt>;
  /** The transformer block, round explainers 02–04. */
  frame: { x: number; y: number; w: number; h: number };
  frameLabel: Mark;
  start: Mark; // "text"
  end: Mark; // "next token"
  /** Where a node's title sits: under it (wide) or right of it (phone). */
  labelSide: 'below' | 'right';
};

export const BLOCK = ['attention', 'residual-and-norm', 'feed-forward'];
export const FRAME_LABEL = 'Transformer block × L';
export const START_LABEL = 'text';
export const END_LABEL = 'next token';
export const CARD_PROMPT = 'Pick a stage to see what it covers.';

export const wide: Layout = {
  width: 1000,
  height: 220,
  r: 22,
  line: { from: { x: 84, y: 104 }, to: { x: 904, y: 104 } },
  nodes: {
    'text-to-vectors': { x: 160, y: 104 },
    attention: { x: 370, y: 104 },
    'residual-and-norm': { x: 510, y: 104 },
    'feed-forward': { x: 650, y: 104 },
    prediction: { x: 846, y: 104 },
  },
  frame: { x: 296, y: 46, w: 428, h: 128 },
  frameLabel: { x: 296, y: 34, anchor: 'start' },
  start: { x: 74, y: 108, anchor: 'end' },
  end: { x: 914, y: 108, anchor: 'start' },
  labelSide: 'below',
};

export const phone: Layout = {
  width: 360,
  height: 640,
  r: 20,
  line: { from: { x: 92, y: 44 }, to: { x: 92, y: 596 } },
  nodes: {
    'text-to-vectors': { x: 92, y: 96 },
    attention: { x: 92, y: 220 },
    'residual-and-norm': { x: 92, y: 320 },
    'feed-forward': { x: 92, y: 420 },
    prediction: { x: 92, y: 544 },
  },
  frame: { x: 24, y: 166, w: 312, h: 308 },
  frameLabel: { x: 336, y: 156, anchor: 'end' },
  start: { x: 92, y: 30, anchor: 'middle' },
  end: { x: 92, y: 618, anchor: 'middle' },
  labelSide: 'right',
};

/** "01" to "05", the explainer's place in the series. */
export const number = (slug: string) =>
  String(explainers.findIndex((e) => e.slug === slug) + 1).padStart(2, '0');

/** Accessible name of a node, e.g. "03 Residual & norm, coming soon". */
export const nodeName = (e: Explainer) =>
  `${number(e.slug)} ${e.title}${e.status === 'complete' ? '' : ', coming soon'}`;

/** The line as an SVG path. */
export const lineD = ({ from, to }: Layout['line']) =>
  `M${from.x} ${from.y} L${to.x} ${to.y}`;

export type CardContent = {
  number: string;
  title: string;
  parts: string;
  badge: { text: 'Live' | 'Coming soon'; live: boolean };
  summary: string;
  link?: { text: 'Read →'; href: string };
};

/** What the card under the graph shows for an explainer. */
export function cardContent(e: Explainer): CardContent {
  const live = e.status === 'complete';
  return {
    number: number(e.slug),
    title: e.title,
    parts: e.parts,
    badge: live
      ? { text: 'Live', live: true }
      : { text: 'Coming soon', live: false },
    summary: e.summary,
    ...(live ? { link: { text: 'Read →', href: explainerHref(e) } } : {}),
  };
}
