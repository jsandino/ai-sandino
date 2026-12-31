# Brief — Prediction and model families explainer (`/transformers/prediction`)

- **Status:** Done
- **Roadmap:** [phase 005](../../roadmap/phase-005.md), step 8 (gated)
- **Source:** the guide's Parts IX–X
  (`src/content/transformers/10-part-9-output-processing.md`,
  `11-part-10-encoder-and-decoder-families.md`); the
  [pattern note](../../design/transformers/explainer-pattern.md);
  [ADR 0030](../../decisions/0030-transformer-sub-pages.md)

## Purpose

The fifth and last explainer: how the last vector becomes the next
token, and how the same blocks make three families of model. Concise,
clear and visual: one visual per section, details left to the PDF.

One PR: this brief (first commit), then the page, which is marked
`complete` in the same PR. It completes phase 005: the phase is marked
Done, and the next step becomes planning phase 006.

## Sections (in order)

| # | id | Section | Visual: its claim | Numbers | Guide |
|---|---|---|---|---|---|
| 01 | `logits` | Logits | The last position's vector times U scores every vocabulary token. A stepper fills z · U = logits, one score worked in full. | guide's toy | §36 |
| 02 | `next-token` | Next token | Softmax turns the scores into probabilities; the likeliest is “mat”. The softmax table, as on the Attention page, “mat” worked in full. | guide's toy | §37–38 |
| 03 | `families` | Model families | Three cards, each with a small attention-pattern grid: full (encoder-only), lower triangle (decoder-only), rectangular cross-attention (encoder–decoder). | shapes | §39–42 |

Left out: the full 3 × 6 logits and probabilities, the overflow trick,
`logits_to_keep`, cross-attention in numbers, the families' training
objectives, the Wang et al. comparison.

### The numbers

From the guide (checked against it by a unit test):

- 01: z is row 2 of page 01's X after RMSNorm (γ = 1), as if the blocks
  had left X unchanged, rounded to two decimals as in the guide:
  (1.60, 0.32, 0.64, 0.96). U = Eᵀ (page 01's embedding matrix, tied).
  Logits from the rounded z: 0.80, 1.25, 0.86, 0.77, 1.25, 0.70.
- 02: logits mat 2.0, floor 1.0, rug 0.5, moon −1.0; exponentials 7.39,
  2.72, 1.65, 0.37; sum 12.12; probabilities 0.61, 0.22, 0.14, 0.03.
- 02 note: −ln 0.61 ≈ 0.50, −ln 0.03 ≈ 3.5.

## Copy

All user-facing text. Captions are stepper steps in order.

| Where | Text | Source |
|---|---|---|
| Lead | The last vector becomes a probability for every possible next token; and the same blocks, wired differently, make the three transformer families. | `transformers.ts` |
| PDF link | Parts IX–X in the guide (PDF) | `transformers.ts` |
| Section labels | 01 · Logits · 02 · Next token · 03 · Model families | placeholder OK |
| Section titles | From vector to scores · From scores to the next token · Same blocks, three families | placeholder OK |
| 01 text | After the last block, each position is a vector of d_model numbers. One last norm steadies its scale, and the unembedding matrix U scores the vector against every token in the vocabulary: one dot product per token, called its logit. Here U is page 01’s embedding matrix, transposed. | §36 |
| 01 matrices | z (1 × 4) · U (4 × 6) = logits (1 × 6), columns labelled by token 0–5. | §36 |
| 01 captions | 1. z: the last position’s vector after the final norm (page 01’s row 2, as if the blocks had left it unchanged). 2. z times column 0 of U: 1.60 × 0.10 + 0.32 × 0.20 + 0.64 × 0.30 + 0.96 × 0.40 = 0.80. 3. The other columns are computed the same way, giving one score per token. Tokens 1 and 4 score highest, 1.25. | §36 |
| 02 text | Softmax turns the scores into probabilities that add up to 1, as in attention but over the whole vocabulary (32,000 tokens in Llama 2). The model picks a next token, appends it, and runs again. | §37–38 |
| 02 table | Label: “After “the cat sat on the”: four candidates from a toy vocabulary.” The softmax table (token · logit · e^logit · probability, and the sum), “mat” highlighted, then “mat, step by step”: logit 2.0; e^2.0 = 7.39; sum 7.39 + 2.72 + 1.65 + 0.37 = 12.12; probability 7.39 ÷ 12.12 = 0.61. | §37 |
| 02 captions | 1. Four candidate next tokens and their logits. 2. Each logit’s exponential: 7.39, 2.72, 1.65, 0.37, which sum to 12.12. 3. Each exponential divided by the sum: 0.61, 0.22, 0.14, 0.03. The highest logit, “mat”, is the likeliest next token. | §37 |
| 02 note | Training compares these with the real next token: the loss is −ln p of the right one, 0.50 if it is “mat” and 3.5 if it is “moon”. Every position trains at once, since the mask keeps each from seeing its answer. | §38 |
| 03 text | The original transformer had two stacks, for translation: an encoder that reads the whole input and a decoder that writes the output. Today’s models use the same blocks in one of three ways, and differ mainly in what each position may see. | §39, §41 |
| 03 cards | Encoder-only: a full grid, “every token sees every other”; reads a whole input, for classification and embeddings; BERT. Decoder-only: a lower triangle, “each token sees itself and earlier ones”; generates text a token at a time; GPT, Llama. Encoder–decoder: a rectangular grid, target rows × source columns, “through cross-attention, every output token sees the whole input”; turns one sequence into another, for translation and speech to text; T5, Whisper. Under the grids: “rows: queries · columns: keys”. | §39–41 |
| 03 caption | Decoder-only models became the usual choice for general-purpose language models: one large model, given a prompt, can do many tasks. | §41 |
| 03 note | The blocks don’t know what language is: image patches (ViT), audio (Whisper) and proteins (ESM-2) pass through the same blocks. Only the ends change: how the input becomes vectors, and what the output predicts. | §42 |

Labels and aria-labels follow the earlier pages’ style and may be
worded while building (placeholder OK).

## Acceptance criteria

- [ ] The page’s numbers live in `src/lib/transformers/prediction.ts`
      and match the guide’s, as listed above.
      → check: `make test-unit`
- [ ] Sections 01–03 appear in order with the ids above, after the hero
      (back link, strip with 05 current, title, lead, PDF link).
      → check: `make test-e2e`
- [ ] Each stepper starts at step 1 and ends with the full result: the
      six logits (01); probabilities 0.61, 0.22, 0.14, 0.03 (02).
      → check: `make test-e2e`
- [ ] The page is `complete`: the hub and the strip link it, the
      Feed-forward page’s pager points to it, and the hub has no
      coming-soon page left.
      → check: `make test-unit`, `make test-e2e`
- [ ] No sideways scroll at 360px; no axe violations.
      → check: `make test-e2e`
- [ ] Every page still meets the Lighthouse thresholds.
      → check: `make build && make lighthouse`

## Human review

- How each visual looks, settled on the running page, per the pattern
  note.
- The copy above, as it reads on the page.
