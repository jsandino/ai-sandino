// §9's RoPE drawing (src/components/transformers/text-to-vectors/Rope.astro):
// two panels start from the same unturned q and k. Rotate turns both pairs
// at once, each vector by θ per step of its position, redrawing the arc
// between them and the live score every frame: the pairs land in different
// places, but the two panels always show the same angle and score. The
// button then resets. With reduced motion the vectors jump.

import { START, ropeFrame } from '@/lib/transformers/rope-view';

interface Pair {
  m: number;
  n: number;
  q: string;
  k: string;
}

const DURATION = 1800; // ms
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const sign = (v: number) => (v < 0 ? `−${-v}` : String(v));
const deg = (d: number) => `${Math.round(d)}°`;

export function mountRope(root: HTMLElement): void {
  const theta = Number(root.dataset.theta);
  const given = JSON.parse(root.dataset.given ?? '{}') as {
    q: string;
    k: string;
  };
  const button = root.querySelector<HTMLButtonElement>('[data-rotate]')!;
  const buttonLabel = root.querySelector<HTMLElement>('[data-rotate-label]')!;
  const caption = root.querySelector<HTMLElement>('[data-rope-caption]')!;
  const intro = caption.textContent ?? '';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const panels = [...root.querySelectorAll<HTMLElement>('[data-panel]')].map(
    (el) => {
      const $ = <T extends Element>(s: string) => el.querySelector<T>(s)!;
      return {
        pair: JSON.parse(el.dataset.panel ?? '{}') as Pair,
        vecs: (['q', 'k'] as const).map((name) => ({
          name,
          line: $<SVGLineElement>(`[data-vec="${name}"] line`),
          label: $<SVGTextElement>(`[data-vec="${name}"] text`),
        })),
        arc: $<SVGPathElement>('[data-arc]'),
        arcLabel: $<SVGTextElement>('[data-arc-label]'),
        qname: $<HTMLElement>('[data-qname]'),
        kname: $<HTMLElement>('[data-kname]'),
        qv: $<HTMLElement>('[data-qv]'),
        kv: $<HTMLElement>('[data-kv]'),
        qt: $<HTMLElement>('[data-qt]'),
        kt: $<HTMLElement>('[data-kt]'),
        gap: $<HTMLElement>('[data-gap]'),
        gapSum: $<HTMLElement>('[data-gap-sum]'),
        score: $<HTMLElement>('[data-score]'),
      };
    },
  );
  type Panel = (typeof panels)[number];

  // t = 0: unturned; t = 1: each vector turned by its position's angle.
  const draw = (p: Panel, t: number) => {
    const f = ropeFrame(t * p.pair.m * theta, t * p.pair.n * theta);
    for (const v of p.vecs) {
      v.line.setAttribute('x2', f[v.name].tip.x.toFixed(1));
      v.line.setAttribute('y2', f[v.name].tip.y.toFixed(1));
      v.label.setAttribute('x', f[v.name].label.x.toFixed(1));
      v.label.setAttribute('y', f[v.name].label.y.toFixed(1));
    }
    p.arc.setAttribute('d', f.arc);
    p.arcLabel.setAttribute('x', f.arcLabel.x.toFixed(1));
    p.arcLabel.setAttribute('y', (f.arcLabel.y + 4).toFixed(1));
    p.arcLabel.textContent = deg(f.gap);
    p.gap.textContent = deg(f.gap);
    p.score.textContent = sign(f.score);
  };

  // The panel at rest, unturned or turned, with its readout.
  const settle = (p: Panel, turned: boolean) => {
    draw(p, turned ? 1 : 0);
    const { m, n } = p.pair;
    const names = turned ? [`q′${m}`, `k′${n}`] : ['q', 'k'];
    p.vecs.forEach((v, i) => (v.label.textContent = names[i]));
    p.qname.textContent = names[0];
    p.kname.textContent = names[1];
    p.qv.textContent = turned ? p.pair.q : given.q;
    p.kv.textContent = turned ? p.pair.k : given.k;
    p.qt.textContent = turned ? `turned ${m * theta}°` : '';
    p.kt.textContent = turned ? `turned ${n * theta}°` : '';
    p.gapSum.textContent = turned
      ? `= ${deg(START)} + (${n} − ${m}) × ${theta}°`
      : '';
  };

  let turned = false;
  let frame = 0;

  const finish = () => {
    panels.forEach((p) => settle(p, turned));
    caption.textContent = turned
      ? `The two pairs landed in different places, but both are the same angle apart, so both score ${panels[0].score.textContent}. Only the distance between the positions counts, and it is 1 in both.`
      : intro;
    const name = turned ? 'Reset' : 'Rotate';
    button.setAttribute('aria-label', name);
    buttonLabel.textContent = name;
  };

  button.addEventListener('click', () => {
    cancelAnimationFrame(frame);
    turned = !turned;
    if (reduce.matches || !turned) {
      finish();
      return;
    }
    // In transit a vector sits at no whole position, so its label drops it.
    panels.forEach((p) =>
      p.vecs.forEach((v) => (v.label.textContent = `${v.name}′`)),
    );
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / DURATION);
      panels.forEach((p) => draw(p, ease(t)));
      if (t < 1) frame = requestAnimationFrame(step);
      else finish();
    };
    frame = requestAnimationFrame(step);
  });
}
