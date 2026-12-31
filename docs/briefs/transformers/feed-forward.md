# Brief — Feed-forward explainer (`/transformers/feed-forward`)

- **Status:** Done
- **Roadmap:** [phase 005](../../roadmap/phase-005.md), step 7 (gated)
- **Source:** the guide's Parts VI and VIII
  (`src/content/transformers/07-part-6-feed-forward-network.md`,
  `09-part-8-the-full-transformer-block.md`); the
  [pattern note](../../design/transformers/explainer-pattern.md);
  [ADR 0030](../../decisions/0030-transformer-sub-pages.md)

## Purpose

The fourth explainer: the network that transforms each token, why it
needs its activation, and the whole block it completes. Concise, clear
and visual: one visual per section, details left to the PDF.

One PR: this brief (first commit), then the page, which is marked
`complete` in the same PR.

## Sections (in order)

| # | id | Section | Visual: its claim | Numbers | Guide |
|---|---|---|---|---|---|
| 01 | `ffn` | Feed-forward network | One token's 4 numbers widen to 8, pass the activation and narrow back to 4: the guide's network figure, every unit connected. | shapes | §25 |
| 02 | `activation` | Activation | The same network without and with ReLU, side by side: each panel a plot over its table, one row worked in full; one stepper drives both. | guide's toy | §26 |
| 03 | `block` | The block | The whole block as a flow: norm and attention, add; norm and FFN, add; the same shape throughout, × L. | shapes | §33–34 |

Left out: GELU and Swish, dying ReLU, the key–value memory idea, rank
collapse, SwiGLU in full (01's note), the model table, the shapes to
the logits (Prediction page), the parameter budget (03's note).

### The numbers

From the guide (checked against it by a unit test):

- 02: W₁ = [1, −1], W₂ = [1, 1]ᵀ. For x = −2, −1, 1, 2: hidden
  (−2, 2), (−1, 1), (1, −1), (2, −2); after ReLU (0, 2), (0, 1),
  (1, 0), (2, 0); output 2, 1, 1, 2, equal to |x|. Without ReLU the same weights give a slope W₁ · W₂ = 0, so every output is 0.
- 03 note: Llama 2 7B, per block: FFN 135.3M, attention 67.1M, block
  202.4M.

## Copy

All user-facing text. Captions are stepper steps in order.

| Where | Text | Source |
|---|---|---|
| Lead | A small network expands each token’s vector, bends it and compresses it back; with it the block is complete, and the model stacks the block L times. | `transformers.ts` |
| PDF link | Parts VI and VIII in the guide (PDF) | `transformers.ts` |
| Section labels | 01 · Feed-forward network · 02 · Activation · 03 · The block | placeholder OK |
| Section titles | Expand, activate, compress · Why the bend matters · The whole block | placeholder OK |
| 01 text | Attention mixes: each token’s output is a blend of the others’ vectors. The feed-forward network (FFN) then transforms each token on its own, with the same weights for every token: it widens the vector, applies a non-linear activation, and narrows it back. | Part VI intro, §25 |
| 01 figure | One token: 4 inputs, 8 hidden units, 4 outputs; every input linked to every hidden unit, every hidden unit to every output. Marked: W₁ (4 × 8), activation, W₂ (8 × 4). | §25 figure |
| 01 caption | Here 4 → 8 → 4; real models widen about 4×, from 512 to 2,048 in the original transformer. The output has the token’s original size, so it can be added back to it. | §25 |
| 01 note | Llama and PaLM use SwiGLU: a second projection of the same input gates the first, deciding how much of each hidden number to keep. | §27 |
| 02 text | Without an activation, a network can only draw straight lines: two linear layers collapse into one, since W₁ times W₂ is a single matrix. Real patterns bend. The simplest shape that bends is \|x\|, a V, and learning it takes an activation. | §26 |
| 02 network | Above the panels, a small diagram: x → h₁ (× 1) and h₂ (× −1) → output (× 1 each); columns labelled input · W₁ · hidden · W₂ · output. Then: “W₁ holds the weights from x to the two hidden units, 1 and −1, so h₁ = x × 1 and h₂ = x × −1. W₂ holds the weights from the hidden units to the output, 1 and 1, so output = h₁ × 1 + h₂ × 1. The right-hand panel applies ReLU to h₁ and h₂ before W₂; the left-hand one doesn’t.” | §26 |
| 02 panels | Two panels side by side (stacked on narrow screens), “without ReLU” and “with ReLU”: the same network, W₁ = [1, −1] and W₂ = [1, 1]. Each has a plot on top (the four target points (−2, 2), (−1, 1), (1, 1), (2, 2) and the output: a flat line at 0 without ReLU, a V through all four with it), then its table (x · h₁, h₂ · [after ReLU] · output · \|x\|), then “x = −1, step by step”. Without: hidden (h₁, h₂) = (−1 × 1, −1 × −1) = (−1, 1); no ReLU (−1, 1) stays (−1, 1); output h₁ × 1 + h₂ × 1 = −1 × 1 + 1 × 1 = 0; any x: x − x = 0: a flat line. With: hidden (h₁, h₂) = (−1 × 1, −1 × −1) = (−1, 1); ReLU (max(0, −1), max(0, 1)) = (0, 1); output h₁ × 1 + h₂ × 1 = 0 × 1 + 1 × 1 = 1; any x: one unit on, the other 0: \|x\|. | §26, computed |
| 02 captions | 1. The same network on both sides, W₁ = [1, −1] and W₂ = [1, 1]. The points are the outputs we want, \|x\|. 2. Each hidden unit multiplies x by its weight in W₁: one gets x, the other −x. 3. With ReLU, the negative unit is set to 0, so exactly one stays on. Without it, both pass through unchanged. 4. W₂ adds the hidden values. Without ReLU they cancel, x − x = 0, for every x: a flat line. With ReLU the output is \|x\|, a V through every point. | §26 |
| 03 text | With the FFN, the block is complete: attention, then the FFN, each with a norm before it and a shortcut around it. The model is this block repeated L times (32 in Llama 2 7B), each with its own weights, and the shape stays n × d_model from block to block. | §33–34 |
| 03 diagram | X → norm, attention → + → H → norm, FFN → + → X′, with shortcuts from X and from H to their +; a dashed frame labelled “block, × L”; one label, “every arrow: n × d_model”. Role colours as in the guide’s block figure. | §33 |
| 03 caption | H = X + attention(norm(X)), then X′ = H + FFN(norm(H)). X′ is the next block’s input. | §33 |
| 03 note | The FFN holds about two-thirds of each block’s weights: in Llama 2 7B, 135.3M of 202.4M, against 67.1M for attention. | §28, §35 |

Labels and aria-labels follow the earlier pages’ style and may be
worded while building (placeholder OK).

## Acceptance criteria

- [ ] The page’s numbers live in `src/lib/transformers/feed-forward.ts`
      and match the guide’s, as listed above.
      → check: `make test-unit`
- [ ] Sections 01–03 appear in order with the ids above, after the hero
      (back link, strip with 04 current, title, lead, PDF link).
      → check: `make test-e2e`
- [ ] The activation stepper starts at step 1 and ends with outputs 2,
      1, 1, 2 and the worked row for x = −1.
      → check: `make test-e2e`
- [ ] The page is `complete`: the hub and the strip link it, and the
      Residual & norm page’s pager points to it.
      → check: `make test-unit`, `make test-e2e`
- [ ] No sideways scroll at 360px; no axe violations.
      → check: `make test-e2e`
- [ ] Every page still meets the Lighthouse thresholds.
      → check: `make build && make lighthouse`

## Human review

- How each visual looks, settled on the running page, per the pattern
  note.
- The copy above, as it reads on the page.
