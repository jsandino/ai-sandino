# Transformers explainer pattern

How a Transformers explainer page is built, from what the hub and
[From text to vectors](../../../src/pages/transformers/text-to-vectors.astro)
shipped (phase 005, steps 2–3). That page is the working reference; this
note says what to copy from it and what its review taught. Tokens and
shared components are in [`design-system.md`](../../design-system.md).

## Page skeleton

- **Top:** the back link and the series strip (`SeriesNav`), the title,
  one lead line (also the page's meta description), and the PDF link
  "Parts … in the guide (PDF)".
- **Sections:** each is a mono label (`05 · Positional encoding`), a title,
  two or three sentences, and one visual in a `tx-visual` panel. A section
  that introduces alternatives previews them first: section 04 names the
  two fixes that 05 and 06 then show.
- **Bottom:** the `Pager`.
- **Code:** the page in `src/pages/transformers/<page>.astro`, one
  component per section in `src/components/transformers/<page>/`, client
  code in `src/scripts/transformers/`, numbers and geometry in
  `src/lib/transformers/`.

## Numbers

- Every number comes from the guide's small worked example and lives in
  `src/lib/transformers/<page>.ts`. A unit test checks it against the
  guide's Part.
- Never invent a number the guide doesn't give. If a visual needs one,
  raise it in the brief as an open question.

## Shared parts

- **Matrix:** role colour, optional row and column labels, cells a stepper
  can light by row or column.
- **Stepper:** ‹ n / N › with a caption; each step lights and reveals.
- **Toggle:** for two or three views of the *same* thing.
- **Softmax table:** softmax for one query, with one row worked in full.
- **Action button:** the round `tx-steps` button with a visible label that
  matches its accessible name (Play, Rotate, then Reset).

## What review taught (step 3)

- **One idea per visual**, stated in its caption or the section text.
- **Explain every mark.** Say what dots, arcs and dashes stand for: the
  wave's dots are the values PE actually holds.
- **Tie a general view back to the worked example.** The column picker
  opens on column 0, which is PE's first column in the stepper above.
- **To show two cases give the same result, show them together.** Side by
  side, animated at once, beats a toggle between them (RoPE's two pairs).
- **Show the arithmetic, not just results.** When a number comes from
  others, work one row through in full (section 04's and 05's row k0), and
  compute in the direction the model does: divide raw scores by √d_k
  rather than scale small ones up.
- **Show live values while something moves,** so the reader watches the
  invariant hold rather than taking it on trust.
- **Never label a state an animation is only passing through:** a vector
  mid-turn is `q′`, not `q′1`.
- **Don't name what the page doesn't explain.** The "Learned" positional
  embedding was cut for this.
- **Prefer a picture the reader can read to an impressive one.** The PE
  heatmap looked good but confused; a single wave with a slider replaced it.
- **When the design is unclear, build variants** on temporary branches in
  separate worktrees and compare them running, rather than in prose.

## Accessibility and layout

- Readable text inside a panel uses `text-2` or stronger, and full
  `text` on a tinted (lit) background, where `text-2` falls below 4.5:1.
- With reduced motion, animations jump to their end state.
- At 360px nothing scrolls sideways. Side-by-side comparisons stay side by
  side on a phone (smaller, with secondary text dropped), so they can still
  be watched together.

## Tests per page

- **Unit:** the page's numbers against the guide.
- **E2e:** section order, each interaction's start and end state, the
  360px check, and an axe scan.

## Process

Each page is a gated step, in one PR:

1. The brief, as the first commit: the sections and their text, the
   one-line claim of each visual, and the guide sections and numbers it
   uses. How a visual looks or moves goes under Human review; it is
   settled on the running page.
2. The build, then review passes on the running page.
