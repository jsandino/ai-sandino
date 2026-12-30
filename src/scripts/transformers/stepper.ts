// Drives a Stepper (src/components/transformers/Stepper.astro): shows its
// controls, starts at step 1, and on each step lights and reveals what the
// step names (src/lib/transformers/stepper.ts). Arrow keys also step while
// focus is on a control. Reduced motion is handled in CSS (no transitions).

import { stateAt, type Step } from '@/lib/transformers/stepper';

export function mountStepper(root: HTMLElement): void {
  const steps = JSON.parse(root.dataset.steps ?? '[]') as Step[];
  const controls = root.querySelector<HTMLElement>('[data-controls]')!;
  const prev = root.querySelector<HTMLButtonElement>('[data-prev]')!;
  const next = root.querySelector<HTMLButtonElement>('[data-next]')!;
  const count = root.querySelector<HTMLElement>('[data-count]')!;
  const caption = root.querySelector<HTMLElement>('[data-caption]')!;
  const all = (sels: string[]) =>
    sels.flatMap((s) => [...root.querySelectorAll<Element>(s)]);
  let at = 0;

  const render = () => {
    const { lit, shown, hidden } = stateAt(steps, at);
    root.querySelectorAll('.lit').forEach((e) => e.classList.remove('lit'));
    all(hidden).forEach((e) => e.classList.add('pending'));
    all(shown).forEach((e) => e.classList.remove('pending'));
    all(lit).forEach((e) => e.classList.add('lit'));
    count.textContent = `${at + 1} / ${steps.length}`;
    caption.textContent = steps[at].caption;
    prev.disabled = at === 0;
    next.disabled = at === steps.length - 1;
    // A disabled button drops focus; hand it to the other one.
    if (document.activeElement === next && next.disabled) prev.focus();
    if (document.activeElement === prev && prev.disabled) next.focus();
  };
  const go = (i: number) => {
    at = Math.max(0, Math.min(steps.length - 1, i));
    render();
  };

  prev.addEventListener('click', () => go(at - 1));
  next.addEventListener('click', () => go(at + 1));
  controls.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') go(at - 1);
    else if (e.key === 'ArrowRight') go(at + 1);
  });
  controls.hidden = false;
  render();
}
