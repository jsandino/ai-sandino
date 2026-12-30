// §7's column picker (src/components/transformers/text-to-vectors/Positional.astro):
// a slider picks one of 64 columns of the sinusoidal encoding and draws it
// as a wave over positions 0–99, left to right: the continuous curve and a
// dot at each whole position, the values the column actually holds. A line
// above gives the column's formula and wavelength.

import { peGrid } from '@/lib/transformers/text-to-vectors';

const fmtWave = (n: number) =>
  n >= 1000 ? Math.round(n).toLocaleString('en') : n.toFixed(1);

export function mountPeWave(root: HTMLElement): void {
  const input = root.querySelector<HTMLInputElement>('[data-col]')!;
  const plot = root.querySelector<SVGSVGElement>('[data-plot]')!;
  const wave = plot.querySelector<SVGPathElement>('[data-wave]')!;
  const dotsG = plot.querySelector<SVGGElement>('[data-dots]')!;
  const formula = root.querySelector<HTMLElement>('[data-formula]')!;
  const dims = Number(input.max) + 1;
  const positions = 100;
  const grid = peGrid(positions, dims);

  // Plot geometry, matching the SVG's viewBox in Positional.astro.
  const X0 = 10;
  const X1 = 590;
  const MID = 52;
  const AMP = 40;
  const x = (p: number) => X0 + ((X1 - X0) * p) / (positions - 1);
  const y = (v: number) => MID - v * AMP;
  const dots = grid.map((_, p) => {
    const dot = document.createElementNS(
      'http://www.w3.org/2000/svg',
      'circle',
    );
    dot.setAttribute('class', 'dot');
    dot.setAttribute('cx', x(p).toFixed(1));
    dot.setAttribute('r', '2');
    dotsG.append(dot);
    return dot;
  });

  const show = (c: number) => {
    const i = Math.floor(c / 2);
    const divisor = 10000 ** ((2 * i) / dims);
    const fn = c % 2 ? 'cos' : 'sin';
    const f = c % 2 ? Math.cos : Math.sin;
    const steps = (positions - 1) * 8;
    wave.setAttribute(
      'd',
      Array.from({ length: steps + 1 }, (_, k) => {
        const p = k / 8;
        return `${k ? 'L' : 'M'}${x(p).toFixed(1)} ${y(f(p / divisor)).toFixed(1)}`;
      }).join(' '),
    );
    dots.forEach((dot, p) => dot.setAttribute('cy', y(grid[p][c]).toFixed(1)));
    plot.classList.toggle('cos', c % 2 === 1);
    formula.textContent = `column ${c}: ${fn}(p / ${divisor.toFixed(divisor < 10 ? 2 : 0)}), one cycle every ${fmtWave(2 * Math.PI * divisor)} positions`;
  };
  input.addEventListener('input', () => show(Number(input.value)));
  show(Number(input.value));
}
