# Phase 005 — Transformer pages

- **Status:** In progress
- **Dates:** 2026-12-24 →

---

## Goal

Take the Transformers topic live: a hub page and five explainer pages that
summarise the guide (`src/content/transformers/`) through diagrams, some
animated, and short text. The site is a summary of the guide, not a copy.

The phase has two blocks. In the first, gated, every decision is settled
and every brief is written to Ready, with a design reference for its look,
before anything is built. In the second, each brief is one `make loop` run
with no intervention, ending in a PR.

## Decided

- Pages: a hub at `/transformers` and five explainers: From text to
  vectors (Parts I–II), Attention (III and V), Many heads (IV), Inside the
  block (VI–VIII), Prediction and model families (IX–X).
- Briefs live in `docs/briefs/transformers/`, one per loop run. A complex
  page may take more than one brief.
- Design references live in `docs/design/transformers/`.
- A page built over several runs ships unlinked: the hub and the series
  navigation show it as "coming soon" until its last brief marks it
  complete (step 1 settles where that status lives).
- Code goes in `transformers/` folders per layer
  ([ADR 0027](../decisions/0027-per-topic-source-folders.md)), with `@/`
  imports ([ADR 0029](../decisions/0029-path-alias.md)).

## Steps

### Block 1: plan (gated)

Each brief step also adds its design reference in
`docs/design/transformers/`, so the loop builds against a fixed look.

| # | Step | Brief | Mode | Status |
|---|---|---|---|---|
| 1 | ADR 0030: sub-page URLs, series navigation and page status, role colours for transformer diagrams (in `design-system.md`) | — | gated | Todo |
| 2 | Hub brief and design reference | `transformers/hub.md` | gated | Todo |
| 3 | From text to vectors: brief and design reference; specifies the shared matrix/stepper component | `transformers/text-to-vectors.md` | gated | Todo |
| 4 | Attention: briefs and design reference (split in two) | `transformers/attention-1.md`, `transformers/attention-2.md` | gated | Todo |
| 5 | Many heads: brief and design reference | `transformers/many-heads.md` | gated | Todo |
| 6 | Inside the block: brief and design reference | `transformers/inside-the-block.md` | gated | Todo |
| 7 | Prediction and model families: brief and design reference | `transformers/prediction.md` | gated | Todo |

### Block 2: build (loop)

One run per brief, in this order. The brief file names are provisional
until block 1 settles the splits.

| # | Step | Brief | Mode | Status |
|---|---|---|---|---|
| 8 | Hub; the topic goes `live` with its full blurb | `transformers/hub.md` | loop | Todo |
| 9 | From text to vectors, and the shared matrix/stepper | `transformers/text-to-vectors.md` | loop | Todo |
| 10 | Attention, part 1 | `transformers/attention-1.md` | loop | Todo |
| 11 | Attention, part 2; the page is complete | `transformers/attention-2.md` | loop | Todo |
| 12 | Many heads | `transformers/many-heads.md` | loop | Todo |
| 13 | Inside the block | `transformers/inside-the-block.md` | loop | Todo |
| 14 | Prediction and model families | `transformers/prediction.md` | loop | Todo |

## Exit criterion

Every step is Done: every brief is Done, the topic is `live`, and all six
pages are complete and reachable from the hub and the series navigation.
