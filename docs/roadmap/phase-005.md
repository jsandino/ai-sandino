# Phase 005 — Transformer pages

- **Status:** Done
- **Dates:** 2026-12-24 → 2026-12-31

---

## Goal

Take the Transformers topic live: a hub page and five explainer pages that
summarise the guide (`src/content/transformers/`) through diagrams, some
animated, and short text. The site is a summary of the guide, not a copy.

The first two pages are built interactively (gated), iterating on the real
page rather than on a written spec, because their look and their shared
components can't be pinned down well in prose. They set the pattern. A
checkpoint then records it in a
[pattern note](../design/transformers/explainer-pattern.md) and decides, on
evidence, how the remaining explainers are built: interactively too, each
PR starting with the page's brief.

## Decided

- Pages: a hub at `/transformers` and five explainers at
  `/transformers/<page>`, in the order data flows through the model: From
  text to vectors (Parts I–II), Attention (III–V), Residual & norm (VII),
  Feed-forward (VI and VIII: the FFN, then the whole block stacked × L),
  Prediction and model families (IX–X)
  ([ADR 0030](../decisions/0030-transformer-sub-pages.md)). The three
  middle ones are the transformer block, in the order of the guide's block
  figure (§33); so the site takes Part VII before Part VI.
- The series navigation and the diagram role colours are in
  [`design-system.md`](../design-system.md#transformers-series-navigation).
- An explainer built over several PRs ships unlinked: it stays
  `coming-soon` in `src/data/transformers.ts` until its last PR marks it
  `complete`.
- Briefs, when a step needs one, live in `docs/briefs/transformers/`;
  design references in `docs/design/transformers/`. The shipped pages are
  the main reference for later ones.
- Code goes in `transformers/` folders per layer
  ([ADR 0027](../decisions/0027-per-topic-source-folders.md)), with `@/`
  imports ([ADR 0029](../decisions/0029-path-alias.md)).

## Steps

Steps 2 and 3 are interactive: one proposal of the page's structure
(sections, diagrams, text from the guide), one round of review, then the
build and a pass or two on the running page, ending in one PR.

| # | Step | Brief | Mode | Status |
|---|---|---|---|---|
| 1 | ADR 0030 (sub-page URLs, `transformers.ts`); series navigation and role colours in `design-system.md`; this plan | — | gated | Done |
| 2 | Hub: pipeline diagram with the five explainers as nodes (coming soon), PDF button, `src/data/transformers.ts`; the topic goes `live` with its full blurb | — | gated | Done |
| 3 | From text to vectors, with the shared matrix/stepper component and the series navigation | — | gated | Done |
| 4 | Checkpoint: write the pattern note from what steps 2–3 shipped, and set the mode of steps 5–8 | — | gated | Done |
| 5 | Attention (the largest page: Q, K, V, many heads, the causal mask; two PRs) | [attention](../briefs/transformers/attention.md) | gated | Done |
| 6 | Residual & norm | [residual-and-norm](../briefs/transformers/residual-and-norm.md) | gated | Done |
| 7 | Feed-forward | [feed-forward](../briefs/transformers/feed-forward.md) | gated | Done |
| 8 | Prediction and model families | [prediction](../briefs/transformers/prediction.md) | gated | Done |

Steps 5–8 are gated (decided at step 4): in step 3 the content held up,
while nearly all review went into how the visuals explain, which a loop
can't settle from a brief.

## Exit criterion

Every step is Done, the topic is `live`, and all six pages are complete
and reachable from the hub and the series navigation.
