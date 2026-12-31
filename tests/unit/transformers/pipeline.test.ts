// The hub's pipeline graph data (src/lib/transformers/pipeline.ts).

import { expect, test } from 'vitest';
import { explainers, type Explainer } from '@/data/transformers';
import {
  BLOCK,
  cardContent,
  nodeName,
  number,
  phone,
  wide,
} from '@/lib/transformers/pipeline';

// Fixtures with a fixed status, so they don't change as pages go live.
const soon: Explainer = { ...explainers[2], status: 'coming-soon' };
const done: Explainer = { ...soon, status: 'complete' };

test('every explainer has a place in both layouts, in reading order', () => {
  for (const [layout, axis] of [
    [wide, 'x'],
    [phone, 'y'],
  ] as const) {
    expect(Object.keys(layout.nodes)).toEqual(explainers.map((e) => e.slug));
    const at = explainers.map((e) => layout.nodes[e.slug][axis]);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  }
});

test('the frame holds the block (02–04) and nothing else', () => {
  expect(BLOCK).toEqual(['attention', 'residual-and-norm', 'feed-forward']);
  for (const layout of [wide, phone]) {
    const { x, y, w, h } = layout.frame;
    for (const e of explainers) {
      const p = layout.nodes[e.slug];
      const inside = p.x > x && p.x < x + w && p.y > y && p.y < y + h;
      expect(inside, e.slug).toBe(BLOCK.includes(e.slug));
    }
  }
});

test('numbers run 01 to 05', () => {
  expect(explainers.map((e) => number(e.slug))).toEqual([
    '01',
    '02',
    '03',
    '04',
    '05',
  ]);
});

test('a node is named by number and title, and says when it is coming soon', () => {
  expect(nodeName(soon)).toBe('03 Residual & norm, coming soon');
  expect(nodeName(done)).toBe('03 Residual & norm');
});

test('the card links a complete page and only a complete page', () => {
  expect(cardContent(done)).toEqual({
    number: '03',
    title: 'Residual & norm',
    parts: 'Part VII',
    badge: { text: 'Live', live: true },
    summary: soon.summary,
    link: { text: 'Read →', href: '/transformers/residual-and-norm' },
  });
  expect(cardContent(soon).link).toBeUndefined();
  expect(cardContent(soon).badge).toEqual({
    text: 'Coming soon',
    live: false,
  });
});
