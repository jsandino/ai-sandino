# Brief — Attention explainer (`/transformers/attention`)

- **Status:** Done
- **Roadmap:** [phase 005](../../roadmap/phase-005.md), step 5 (gated)
- **Source:** the guide's Parts III–V
  (`src/content/transformers/04-part-3-scaled-dot-product-attention.md`,
  `05-part-4-multi-head-attention.md`, `06-part-5-causal-masking.md`);
  the [pattern note](../../design/transformers/explainer-pattern.md);
  [ADR 0030](../../decisions/0030-transformer-sub-pages.md)

## Purpose

The second explainer: how each token gathers what it needs from the
others. One attention head from X to its output (Part III), then many
heads at once and the causal mask (Parts IV–V). It follows the pattern
note, and picks up where page 01 ends: the worked example starts from
page 01's X.

## Two PRs

- **PR A:** this brief (first commit), the page and sections 01–06. The
  page is built but stays `coming-soon` in `src/data/transformers.ts`, so
  nothing links to it.
- **PR B:** sections 07–08; marks the page `complete`, which links it from
  the hub, the strip and page 01's pager.

## Sections (in order)

Every number is the guide's worked example (n = 3, d_model = 4, d_k = 3),
except section 04's, which are illustrative and approved by Javier.

| # | id | Section | Visual: its claim | Numbers | Guide |
|---|---|---|---|---|---|
| 01 | `qkv` | Ask, advertise, offer | Each token makes a query, a key and a value; "creature" asks for adjectives, "fluffy" answers, and fluffy's value flows into creature. | — | §10 |
| 02 | `projections` | Three views of the same X | Q, K and V all come from X through their own matrices. A stepper computes Q = X·W_Q row by row; K and V are given. | X, W_Q, Q, K, V | §11 |
| 03 | `scores` | Every query against every key | QKᵀ holds every query–key score in an n × n matrix. A stepper fills row 0, then the rest. | QKᵀ | §12 |
| 04 | `scaling` | Keeping scores in range | Unscaled scores at d_k = 64 make softmax all-or-nothing; divided by √d_k they stay spread. Two panels side by side show the arithmetic for each. | illustrative | §13 |
| 05 | `softmax` | From scores to weights | Softmax turns a row of scores into weights that sum to 1. A stepper reveals the softmax table a stage at a time: scores, exponentials and their sum, weights; row k0 is worked in full. | QKᵀ and scaled row 0, A | §14 |
| 06 | `weighted-sum` | Mixing the values | Each output row mixes the value rows in the proportions of its weights; with one-hot V the output equals A. | A, V, AV | §15 |
| 07 | `heads` | Several patterns at once | Every head reads all of X through its own projections, runs attention and outputs 3 × 2; the outputs are joined and mixed by W_O. A flow of matrices drawn to scale. Notes: the stacked W_Q, heads' roles, the weight count, GQA. | shapes | §17–21 |
| 08 | `mask` | No peeking ahead | The mask hides the future; softmax shares each row's weight over what is left. A stepper on the example's scores. | scaled scores, masked A | §22–23 |

Left out: self- vs cross-attention (§24, belongs to the Prediction page
with Part X), the parameter table (§20, one line in 07 instead),
FlashAttention (§23).

### The numbers

From the guide (checked against it by a unit test):

- X (page 01's), W_Q = [[1,0,0],[0,1,0],[0,0,1],[1,0,1]],
  Q = [[0.50,0.40,0.30],[0.90,0.20,0.60],[0.80,0.10,0.50]]
- K = [[0.40,0.10,0.50],[0.70,0.30,0.20],[0.20,0.50,0.40]], V = I₃
- QKᵀ = [[0.39,0.53,0.42],[0.68,0.81,0.52],[0.58,0.69,0.41]]
- QKᵀ/√3 = [[0.225,0.306,0.242],[0.393,0.468,0.300],[0.335,0.398,0.237]]
- row 0: exponentials 1.253, 1.358, 1.274; sum 3.885
- A = AV = [[0.322,0.350,0.328],[0.334,0.361,0.305],[0.336,0.359,0.305]]
- masked A = [[1.000,0,0],[0.481,0.519,0],[0.336,0.359,0.305]]

Illustrative (section 04, approved by Javier): one query's raw dot
products with three keys at d_k = 64, 4, 12, −6.4, give weights 0.0003,
0.9997 and under 0.0001; divided by √64 = 8 (the guide's spread at
d_k = 64), 0.5, 1.5, −0.8, they give 0.25, 0.68, 0.07.

## Copy

All user-facing text. Captions are stepper steps in order.

| Where | Text | Source |
|---|---|---|
| Lead | How each token gathers what it needs from the others: queries, keys and values, many heads at once, and a mask that hides the future. | §10, §17, §22 |
| PDF link | Parts III–V in the guide (PDF) | `transformers.ts` |
| Section labels | 01 · Queries, keys and values · 02 · Projections · 03 · Scores · 04 · Scaling · 05 · Softmax · 06 · Weighted sum · 07 · Multi-head attention · 08 · Causal mask | placeholder OK |
| 01 text | Attention lets each token pull in information from the others. Every token makes three vectors: a query (what it is looking for), a key (what it offers for matching) and a value (what it hands over when matched). | §10 |
| 01 cards | fluffy: query —, key “I am an adjective”, value “fluffy-ness”. creature: query “Are there any adjectives in front of me?”, key “I am a noun”, value “I am a creature”. | §10–11 |
| 01 caption | “creature” asks for adjectives; “fluffy” advertises one, so its value flows into “creature”. | §10 |
| 02 text | Q, K and V are not three inputs. Each comes from the same X through its own learned matrix: | §11 |
| 02 equations | Q = X · W_Q, K = X · W_K, V = X · W_V, on their own line, spaced apart | §11 |
| 02 captions | 1. X is page 01's matrix: one row per token. 2. Row 0 of X times each column of W_Q gives row 0 of Q: 0.50, 0.40, 0.30. 3. Rows 1 and 2 follow the same way. 4. K and V come from their own matrices; here they are given, with V one-hot so the result is easy to read. | §11 |
| 02 note | Position is left out to keep the numbers small. With RoPE, Q and K would also be turned by position (page 01, section 06). | §11; page 01 |
| 03 text | Each query is compared with every key by a dot product. The result has one row per query: the larger a score, the better that key matches. | §12 |
| 03 captions | 1. Query 0 · key 0 = 0.39. 2. Against keys 1 and 2: 0.53 and 0.42, so query 0 matches key 1 best. 3. The other rows fill the same way. | §12 |
| 03 note | n × n scores: doubling the length of the text quadruples this work. | §12 |
| 04 text | Dot products of longer vectors spread wider: about √d_k, which is 8 when d_k = 64. Softmax turns large scores into all-or-nothing weights, so every score is divided by √d_k first. | §13 |
| 04 label | Illustrative scores, not the guide's example | Javier |
| 04 explainer | One query scored against three keys, with d_k = 64. Each weight is e^score divided by the sum of all three: softmax, step by step in section 05. | §13–14 |
| 04 panels | Two panels side by side, divided by a rule, each a table (key · score · e^score · weight, and the sum) with row k0 highlighted. Left, "not divided": the raw dot products, at d_k = 64. Right, "divided by √d_k": the same scores ÷ 8 (√64 = 8). | §13 |
| 04 worked rows | Under each table, "Row k0, step by step": score (4.00; or 4.00 ÷ 8 = 0.50), e^score (e^4.00 = 54.60; e^0.50 = 1.65), sum (54.60 + 162,755 + 0.0017 = 162,809; 1.65 + 4.48 + 0.45 = 6.58), weight (54.60 ÷ 162,809 = 0.0003; 1.65 ÷ 6.58 = 0.25). | computed |
| 04 captions | Not divided: one key takes everything, leaving the model almost nothing to learn from the rest. Divided: every key keeps some weight, and the model can learn from all of them. | §13 |
| 04 note | In the worked example d_k = 3, so every score is divided by √3 ≈ 1.73: 0.39 becomes 0.225. | §13 |
| 05 text | Softmax turns each row of scores into weights that are positive and sum to 1: how much attention a query gives each token. | §14 |
| 05 table | The softmax table for query 0 (key · QKᵀ · ÷ √3 · e^score · weight, and the sum), row k0 highlighted, then "Row k0, step by step": score 0.39 ÷ √3 = 0.225; e^0.225 = 1.253; sum 1.253 + 1.358 + 1.274 = 3.885; weight 1.253 ÷ 3.885 = 0.322. | §14 |
| 05 captions | 1. Row 0 of QKᵀ, divided by √3: 0.225, 0.306, 0.242. 2. Each score’s exponential: 1.253, 1.358, 1.274, which sum to 3.885. 3. Each exponential divided by the sum: 0.322, 0.350, 0.328. These are query 0’s attention weights, row 0 of A; they add up to 1. | §14 |
| 05 note | The weights are nearly even because the example is tiny. Trained models often put most of the weight on a few tokens. | §14 |
| 06 text | Each output row is a mix of all the value rows, in the proportions of its weights. This is where information moves between tokens. | §15 |
| 06 intro | A holds every query’s weights: row 0 is section 05’s result, and rows 1 and 2 come from the same steps on the other rows of QKᵀ. (A's columns are labelled k0–k2; row 0 is lit.) | §14–15 |
| 06 caption | V is one-hot, so each output row equals its row of weights: you can read off who attended to whom. In a real model V holds learned vectors, and the output mixes them. | §15 |
| 07 text | One head gives each token one way of attending. Several heads run side by side, each with its own projections, so one can follow the previous word while another tracks the subject. Their outputs are joined and mixed by W_O. | §17, §19 |
| 07 text, second paragraph | Every head reads all of X; what is smaller is each head’s vectors (d_k = d_model / h), so all heads together cost about what one full-size head would. | §11, §18 |
| 07 captions | 1. X: 3 tokens, 4 numbers each. Both heads read all of it. 2. Each head projects X through its own W_Q, W_K and W_V (4 × 2 each): every token’s whole embedding goes in, and 2 numbers per vector come out. 3. Each head runs attention on its own Q, K and V, as in sections 03–06, and outputs 3 × 2. 4. The two outputs side by side make a 3 × 4 concatenation. 5. W_O (4 × 4) mixes the heads into the output: 3 × 4, the same shape as X. | §18–19 |
| 07 flow | A flow of matrices drawn to scale as grids of cells: X 3 × 4 → two head lanes (W_Q, W_K, W_V; Q, K, V; "head 1: attention"; head 1 3 × 2) → concat 3 × 4 → W_O 4 × 4 → output 3 × 4. Shapes only: the guide gives no weights for its two-head example. | §18–19 |
| 07 notes | In practice the heads’ W_Q matrices sit side by side as one d_model × d_model matrix, so a single X · W_Q makes every head’s queries, and their columns are split by head. The same arithmetic, in one multiplication. · Studies of trained models find heads that attend to the previous token, and induction heads that complete repeated patterns. · Weights, in this example: each head’s W_Q, W_K and W_V are 4 × 2, so 24 per head and 48 for both; W_O adds 4 × 4 = 16. That makes 64 = 4 × d_model²: side by side, the heads’ matrices form three d_model × d_model matrices, plus W_O. In Llama 2 7B (d_model = 4,096) that is about 67 million per layer. · Many recent models share keys and values across groups of heads (grouped-query attention). It shrinks the memory kept for each token while generating: for Llama 2 70B at 4,096 tokens, 1.25 GiB instead of 10 GiB. | §17, §20, §21 |
| 08 text | A model that predicts the next token must not see it. The causal mask lets each token attend only to itself and earlier tokens: future scores are set to −∞ before softmax, so their weights become 0. | §22–23 |
| 08 matrices | scaled scores + M (0 on and below the diagonal, −∞ above) = masked → softmax → A | §23 |
| 08 table | "Query 1, after the mask": the softmax table (key · masked · e^score · weight, and the sum), then "q1, step by step": score (k0) 0.393 + 0 (mask: allowed) = 0.393; score (k2) 0.300 + −∞ (mask: future) = −∞, so e^−∞ = 0; e^0.393 = 1.481; sum 1.481 + 1.596 + 0.000 = 3.077; weight 1.481 ÷ 3.077 = 0.481. | §23, computed |
| 08 captions | 1. The example's scaled scores. 2. The mask M is added: 0 where a key is the query’s own position or earlier, so the score stays; −∞ where it is in the future, so the score becomes −∞. 3. Softmax on the masked scores: every future key gets weight 0, and its share goes to the allowed keys, in the same proportions as before. Each row still adds up to 1. 4. Row 0 sees only itself (1.000); row 2 sees everything, so it doesn't change. | §23 |

Labels, aria-labels and matrix captions (`Q 3 × 3`) follow page 01's
style and may be worded while building (placeholder OK).

## Acceptance criteria

PR A:

- [ ] The page's numbers live in `src/lib/transformers/attention.ts` and
      match the guide's, as listed above, to the decimals shown.
      → check: `make test-unit`
- [ ] Sections 01–06 appear in order with the ids above, after the hero
      (back link, strip with 02 current, title, lead, PDF link).
      → check: `make test-e2e`
- [ ] Each stepper starts at step 1 and its last step shows the full
      result: Q (02), QKᵀ (03), row 0's weights (05).
      → check: `make test-e2e`
- [ ] Section 04 shows both cases side by side: weights 0.0003, 0.9997,
      < 0.0001 not divided, and 0.25, 0.68, 0.07 divided by √64.
      → check: `make test-unit`, `make test-e2e`
- [ ] The page stays `coming-soon`, so the hub doesn't link it.
      → check: `make test-unit`, `make test-e2e`
- [ ] No sideways scroll at 360px; no axe violations.
      → check: `make test-e2e`
- [ ] Every page still meets the Lighthouse thresholds.
      → check: `make build && make lighthouse`

PR B:

- [ ] Sections 07–08 follow 06 with the ids above.
      → check: `make test-e2e`
- [ ] The mask stepper ends on the masked weights; row 1 reads 0.481,
      0.519, 0. → check: `make test-e2e`
- [ ] The page is `complete`: the hub and the strip link it, and page
      01's pager points to it. → check: `make test-unit`, `make test-e2e`
- [ ] No sideways scroll at 360px; no axe violations; Lighthouse passes.
      → check: `make test-e2e`, `make build && make lighthouse`

## Human review

- How each visual looks and moves: the creature–fluffy graphic (01), the
  softmax tables (04, 05, 08) and the flow of matrices through the heads
  (07). Settled
  on the running page, per the pattern note.
- The copy above, as it reads on the page.
