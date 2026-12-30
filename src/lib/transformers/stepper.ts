// The stepper's model (src/components/transformers/Stepper.astro): which
// selectors are lit and which are shown at a given step. Kept pure so it
// can be unit tested; src/scripts/transformers/stepper.ts applies it.

export type Step = {
  caption: string;
  /** Selectors lit at this step only. */
  lit?: string[];
  /** Selectors shown from this step on (hidden before it). */
  show?: string[];
};

export type StepState = { lit: string[]; shown: string[]; hidden: string[] };

/** What step `i` (0-based) lights, shows and keeps hidden. */
export function stateAt(steps: Step[], i: number): StepState {
  const shownBy = (s: Step) => s.show ?? [];
  const shown = steps.slice(0, i + 1).flatMap(shownBy);
  const hidden = steps.slice(i + 1).flatMap(shownBy);
  return { lit: steps[i].lit ?? [], shown, hidden };
}
