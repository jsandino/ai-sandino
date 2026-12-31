# Brief — Residual & norm explainer (`/transformers/residual-and-norm`)

- **Status:** Done
- **Roadmap:** [phase 005](../../roadmap/phase-005.md), step 6 (gated)
- **Source:** the guide's Part VII
  (`src/content/transformers/08-part-7-residual-connections-and-normalization.md`);
  the [pattern note](../../design/transformers/explainer-pattern.md);
  [ADR 0030](../../decisions/0030-transformer-sub-pages.md)

## Purpose

The third explainer: the two pieces wrapped around every sub-layer, and
why a deep stack needs them. Essentials only: the how and the why, one
visual per section. Details (γ and β, parameter counts, model variants)
stay in the PDF.

One PR: this brief (first commit), then the page, which is marked
`complete` in the same PR.

## Sections (in order)

| # | id | Section | Visual: its claim | Numbers | Guide |
|---|---|---|---|---|---|
| 01 | `residual` | Residual connection | y = x + F(x): x goes through the sub-layer and around it, and the two add up. Grids of cells drawn to scale, as in Attention's section 07: x 3 × 4 + F(x) 3 × 4 = y 3 × 4. | shapes | §29 |
| 02 | `gradient` | Why it helps | A stepper over depth: the gradient left after 1, 10, 50 and 100 layers that each scale it by 0.01, without and with shortcuts. | guide's toy | §29 |
| 03 | `norm` | Normalization | A stepper takes one token's vector through LayerNorm: recenter, then rescale, worked in full. | guide's example | §30–31 |
| 04 | `placement` | Where the norm goes | Post-norm and pre-norm blocks side by side. | shapes | §32 |

Left out: the gradient equation, the residual stream as its own section
(one sentence in 01), γ and β, BatchNorm, RMSNorm worked in full (03's
note), the parameter counts, and the post-2020 variants (Sun et al.,
Gemma 2, OLMo 2, the Llama block formula).

### The numbers

From the guide (checked against it by a unit test):

- 02: 0.01ᴸ and 1.01ᴸ at L = 1, 10, 50, 100: 0.01, 10⁻²⁰, 10⁻¹⁰⁰,
  10⁻²⁰⁰; 1.010, 1.105, 1.645, 2.705.
- 03: x = (2, −1, 0, 5); μ = 1.5; x − μ = (0.5, −2.5, −1.5, 3.5);
  σ² = 5.25, √σ² ≈ 2.291; LayerNorm(x) ≈ (0.218, −1.091, −0.655, 1.528).
- 03 note: RMS = √7.5 ≈ 2.739; RMSNorm(x) ≈ (0.730, −0.365, 0, 1.826).

## Copy

All user-facing text. Captions are stepper steps in order.

| Where | Text | Source |
|---|---|---|
| Lead | Each sub-layer’s output is added back to its input, and normalization keeps every token’s numbers in a stable range, so dozens of blocks can be stacked and still train. | `transformers.ts`, Part VII intro |
| PDF link | Part VII in the guide (PDF) | `transformers.ts` |
| Section labels | 01 · Residual connection · 02 · Why it helps · 03 · Normalization · 04 · Where the norm goes | placeholder OK |
| Section titles | Add, don’t replace · A path for the learning signal · Keeping the scale steady · Before the sub-layer, or after the add | placeholder OK |
| 01 text | Every sub-layer, attention or feed-forward, is wrapped in a shortcut: its input is added to its output. Each layer adds to the vectors flowing through the model instead of replacing them. | §29 |
| 01 caption | y = x + F(x). The addition needs x and F(x) to have the same shape, which is why every layer keeps d_model numbers per token. | §29 |
| 02 text | Training sends a learning signal, the gradient, back from the output through every layer. If each layer shrinks it, the early layers of a deep stack barely learn. The shortcut gives the signal a path around each layer’s weights. | §29 |
| 02 table | Label: “A one-number toy: real layers are matrices.” Then: “Each number is how much of the gradient is left after L layers, when every layer multiplies it by 0.01. With a shortcut, the layer adds its 0.01 to the 1 that the shortcut passes through unchanged: 1 + 0.01 = 1.01.” Columns: layers (L) · without: 0.01ᴸ · with: 1.01ᴸ. Under the table, shown with the 10-layer row, “10 layers, step by step”: without 0.01 × 0.01 × … × 0.01 (10 times) = 0.01¹⁰ = 10⁻²⁰; with 1.01 × 1.01 × … × 1.01 (10 times) = 1.01¹⁰ ≈ 1.105. | §29 |
| 02 captions | 1. One layer scales the gradient by 0.01. Without a shortcut 0.01 gets through; with one, 1 + 0.01 = 1.01. 2. 10 layers: 0.01¹⁰ = 10⁻²⁰, against 1.01¹⁰ ≈ 1.105. 3. 50 layers: 10⁻¹⁰⁰, against ≈ 1.645. 4. 100 layers: 10⁻²⁰⁰, so nothing reaches the first layers; with shortcuts ≈ 2.7, and the signal arrives. | §29 |
| 03 text | Each layer adds its output to the stream, so as blocks stack up the numbers can drift, growing larger or smaller from layer to layer. Large values make large attention scores, and softmax turns those into all-or-nothing weights (Attention, section 04). Layer normalization fixes the scale: it rescales each token’s vector on its own, subtracting its mean and dividing by its standard deviation. | Part VII intro, §30, §32; §13 (Attention 04) |
| 03 table | One row per entry: x · x − μ · ÷ √σ², then worked lines: μ = (2 − 1 + 0 + 5) ÷ 4 = 1.5; σ² = (0.5² + 2.5² + 1.5² + 3.5²) ÷ 4 = 5.25; √5.25 ≈ 2.291; first entry 0.5 ÷ 2.291 = 0.218. | §30 |
| 03 captions | 1. One token’s vector: 2, −1, 0, 5. 2. Recenter: the mean is 1.5; subtracting it gives 0.5, −2.5, −1.5, 3.5. 3. Rescale: dividing by √5.25 ≈ 2.291 gives 0.218, −1.091, −0.655, 1.528, with mean 0 and variance about 1. Whatever the scale of x, the result is the same: multiply it by 100 and nothing changes. | §30 |
| 03 note | Llama and many recent models use RMSNorm, which skips the recentering and divides by the root mean square: here √7.5 ≈ 2.739, giving 0.730, −0.365, 0, 1.826. It is cheaper, and the scale is still fixed. | §31 |
| 04 text | The original transformer normalized after the addition (post-norm). Most recent models normalize the sub-layer’s input instead (pre-norm), so the shortcut carries x untouched. | §32 |
| 04 diagrams | Side by side (stacked on phones). Post-norm: x → F → + → norm → y. Pre-norm: x → norm → F → + → y. In both, x also goes straight to the +. Role colours as in the guide’s figure: x and y input, F transform, + mix, norm output. | §32 |
| 04 caption | Pre-norm trains well without the slow learning-rate warm-up that post-norm needs. | §32 |

Labels, aria-labels and matrix captions (`x 3 × 4`) follow the earlier
pages’ style and may be worded while building (placeholder OK).

## Acceptance criteria

- [ ] The page’s numbers live in `src/lib/transformers/residual-norm.ts`
      and match the guide’s, as listed above, to the decimals shown.
      → check: `make test-unit`
- [ ] Sections 01–04 appear in order with the ids above, after the hero
      (back link, strip with 03 current, title, lead, PDF link).
      → check: `make test-e2e`
- [ ] Each stepper starts at step 1 and its last step shows the full
      result: 10⁻²⁰⁰ and 2.705 (02); 0.218, −1.091, −0.655, 1.528 (03).
      → check: `make test-e2e`
- [ ] The page is `complete`: the hub and the strip link it, and the
      Attention page’s pager points to it.
      → check: `make test-unit`, `make test-e2e`
- [ ] No sideways scroll at 360px; no axe violations.
      → check: `make test-e2e`
- [ ] Every page still meets the Lighthouse thresholds.
      → check: `make build && make lighthouse`

## Human review

- How each visual looks and moves, settled on the running page, per the
  pattern note.
- The copy above, as it reads on the page.
