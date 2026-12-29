// The hub's pipeline graph: card, entrance and the token pulse
// (docs/design-system.md#motion).
//
// Interaction follows the landing graph: hover or focus previews a stage on
// the card; a click opens a complete page (its node is a real link), a tap
// only selects it, so touch visitors can read the card first; Enter or
// Space selects a coming-soon stage and Escape clears. Once the graph
// scrolls into view the nodes fade up left to right, then the line draws
// in and the block's frame fades in; after that a small accent dot runs the
// line from "text" to "next token" every few seconds, passing under each
// stage. Under reduced motion nothing is hidden, moved or looped.

import { CARD_PROMPT, type CardContent } from '@/lib/transformers/pipeline';

const DELAY = 150;
const STAGGER = 160;
const FADE_MS = 900;
const RISE = 12; // px
const DRAW_MS = 1100;
const PULSE_MS = 2600;
const PULSE_GAP = [2500, 5000]; // ms between pulses, picked at random

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;

type Card = CardContent & { slug: string };

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  text = '',
) {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

function fillCard(card: HTMLElement, c: Card | null) {
  // Already showing this one: keep the DOM, so a link being tapped or
  // focused is never swapped out from under the visitor.
  if (card.dataset.shown === (c?.slug ?? '')) return;
  card.dataset.shown = c?.slug ?? '';
  card.classList.toggle('empty', !c);
  if (!c) {
    card.replaceChildren(el('p', 'card-prompt', CARD_PROMPT));
    return;
  }
  const head = el('div', 'card-head');
  head.append(
    el('h3', '', c.title),
    el('span', c.badge.live ? 'badge live' : 'badge', c.badge.text),
  );
  card.replaceChildren(
    el('span', 'card-number', `${c.number} · ${c.parts}`),
    head,
    el('p', 'card-text', c.summary),
  );
  if (c.link) {
    const a = el('a', 'card-link', c.link.text);
    a.href = c.link.href;
    card.append(a);
  }
}

function wire(root: HTMLElement, cards: Card[]) {
  const card = root.querySelector<HTMLElement>('[data-card]')!;
  const nodes = [...root.querySelectorAll<SVGElement>('.node')];
  const tap = matchMedia('(hover: none)');
  let selected: string | null = null;

  const show = (slug: string | null) => {
    nodes.forEach((n) => {
      n.classList.toggle('on', n.dataset.node === slug);
      n.classList.toggle('dim', slug !== null && n.dataset.node !== slug);
    });
    fillCard(card, cards.find((c) => c.slug === slug) ?? null);
  };
  const restore = () => show(selected);
  const toggle = (slug: string) => {
    selected = selected === slug ? null : slug;
    restore();
  };

  nodes.forEach((n) => {
    const slug = n.dataset.node!;
    const isLink = n.tagName.toLowerCase() === 'a';
    n.addEventListener('mouseenter', () => {
      if (!selected) show(slug);
    });
    n.addEventListener('focus', () => show(slug));
    n.addEventListener('click', (e) => {
      if (isLink && !tap.matches) return; // a click opens the page
      e.preventDefault();
      toggle(slug);
    });
    n.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        selected = null;
        restore();
      } else if (!isLink && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        toggle(slug);
      }
    });
  });
  root.addEventListener('mouseleave', restore);
  root.addEventListener('focusout', (e) => {
    if (!(e.relatedTarget instanceof Element && root.contains(e.relatedTarget)))
      restore();
  });
  fillCard(card, null);
}

function entrance(svg: SVGSVGElement) {
  const bodies = [...svg.querySelectorAll<SVGGElement>('.node .body')];
  const line = svg.querySelector<SVGPathElement>('.line')!;
  const frame = svg.querySelector<SVGGElement>('.frame')!;
  const drawAt = DELAY + bodies.length * STAGGER;
  const done = drawAt + 200 + DRAW_MS;

  const draw = (e: SVGElement, t: number) => {
    e.style.strokeDashoffset = t < 1 ? String(1 - easeInOut(t)) : '0';
    e.style.strokeDasharray = t < 1 ? '1' : 'none';
  };
  const frameAt = (elapsed: number) => {
    bodies.forEach((b, i) => {
      const k = easeOut(clamp01((elapsed - DELAY - i * STAGGER) / FADE_MS));
      b.style.opacity = String(k);
      b.setAttribute('transform', `translate(0 ${RISE * (1 - k)})`);
    });
    draw(line, clamp01((elapsed - drawAt) / DRAW_MS));
    // The frame fades in: drawing it would lose its dashes.
    frame.style.opacity = String(
      easeOut(clamp01((elapsed - drawAt - 200) / DRAW_MS)),
    );
  };
  return { frameAt, done };
}

/** A dot that runs the line every few seconds, under the stages. */
function pulse(svg: SVGSVGElement) {
  const line = svg.querySelector<SVGPathElement>('.line')!;
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('class', 'pulse');
  dot.setAttribute('r', '4');
  dot.style.opacity = '0';
  line.after(dot);
  // The line is straight, so the dot moves between its ends.
  const { from, to } = JSON.parse(line.dataset.line!) as {
    from: { x: number; y: number };
    to: { x: number; y: number };
  };

  const run = () => {
    const t0 = performance.now();
    const step = (now: number) => {
      const t = clamp01((now - t0) / PULSE_MS);
      const k = easeInOut(t);
      dot.setAttribute('cx', String(from.x + (to.x - from.x) * k));
      dot.setAttribute('cy', String(from.y + (to.y - from.y) * k));
      dot.style.opacity = String(Math.min(1, t * 10, (1 - t) * 10));
      if (t < 1) requestAnimationFrame(step);
      else schedule();
    };
    requestAnimationFrame(step);
  };
  const schedule = () => {
    const [lo, hi] = PULSE_GAP;
    setTimeout(run, lo + Math.random() * (hi - lo));
  };
  return run;
}

function animate(root: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const svgs = [...root.querySelectorAll<SVGSVGElement>('svg.pipeline')];
  const rigs = svgs.map(entrance);
  root.dataset.anim = 'ready';

  const play = () => {
    const t0 = performance.now();
    const loop = (now: number) => {
      const elapsed = now - t0;
      rigs.forEach((r) => r.frameAt(elapsed));
      if (elapsed < rigs[0].done) requestAnimationFrame(loop);
      else svgs.forEach((svg) => pulse(svg)());
    };
    requestAnimationFrame(loop);
  };

  const seen = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      play();
    },
    { threshold: 0.25 },
  );
  seen.observe(root);
}

export function mountPipelineGraph(root: HTMLElement): void {
  wire(root, JSON.parse(root.dataset.cards ?? '[]') as Card[]);
  animate(root);
}
