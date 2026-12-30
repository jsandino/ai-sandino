// §1's play button (src/components/transformers/text-to-vectors/Parallel.astro):
// the recurrent row lights one token per tick, the transformer row lights all
// of them on the first tick. Plays once when scrolled into view. Under
// reduced motion the final state shows at once and play does nothing.

const TICK = 450; // ms per recurrent step

export function mountParallel(root: HTMLElement): void {
  const rnn = [...root.querySelectorAll<SVGGElement>('.tok.rnn')];
  const tf = [...root.querySelectorAll<SVGElement>('.tok.tf, .link')];
  const rnnSteps = root.querySelector('.rnn-steps')!;
  const tfSteps = root.querySelector('.tf-steps')!;
  const play = root.querySelector<HTMLButtonElement>('[data-play]')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let timers: ReturnType<typeof setTimeout>[] = [];

  const settle = () => {
    root.classList.remove('playing');
    [...rnn, ...tf].forEach((e) => e.classList.add('lit'));
  };
  const run = () => {
    if (reduce.matches) return settle();
    timers.forEach(clearTimeout);
    root.classList.add('playing');
    root.querySelectorAll('.lit').forEach((e) => e.classList.remove('lit'));
    const at = (ms: number, f: () => void) => timers.push(setTimeout(f, ms));
    at(TICK, () => {
      tf.forEach((e) => e.classList.add('lit'));
      tfSteps.classList.add('lit');
    });
    rnn.forEach((t, i) => at(TICK * (i + 1), () => t.classList.add('lit')));
    at(TICK * (rnn.length + 1), () => {
      rnnSteps.classList.add('lit');
      timers = [];
      settle();
    });
  };

  settle();
  play.addEventListener('click', run);
  const seen = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      run();
    },
    { threshold: 0.5 },
  );
  seen.observe(root);
}
