# Research

Summaries returned by the `researcher` sub-agent (`.claude/agents/researcher.md`),
kept so the project never re-investigates a question it has already answered.
**Check the index below before delegating a research question.**

## Conventions

- **Numbered like ADRs:** `NNNN-<slug>.md`, four digits, zero-padded and
  sequential. Numbers are never reused.
- **Header:** every file starts with this block, followed by the researcher's
  structured summary as returned:

  ```markdown
  # NNNN — <Title>

  - **Date:** YYYY-MM-DD
  - **Status:** Current | Superseded by NNNN-slug
  - **Question:** <the question that was researched>

  ---
  ```

- **Snapshots, not living docs.** If a summary goes stale, write a new one
  that says "Supersedes NNNN" in its header, and change only the old one's
  **Status** line.
- **Indexed:** every summary appears in the table below in the same commit
  that adds it.

## Index

| # | Title | Date | Status |
|---|---|---|---|
| [0001](0001-pr-description-template.md) | PR description templates and Conventional Commit PR titles | 2026-10-07 | Current |
| [0002](0002-link-checking.md) | Internal link and anchor checking in CI | 2026-10-08 | Current |
| [0003](0003-lighthouse-ci.md) | Lighthouse CI for the static build, without public upload | 2026-10-08 | Current |
| [0004](0004-lint-format-typecheck.md) | Formatting, linting and type checking for Astro 7 + Tailwind v4 | 2026-10-11 | Current |
| [0005](0005-ralph-loop.md) | Huntley's loop ("Ralph") and headless Claude Code | 2026-10-14 | Current |
| [0006](0006-test-layers.md) | Unit and end-to-end test layers for a static Astro 7 site | 2026-10-16 | Current |
| [0007](0007-social-preview-image.md) | Social preview images (og:image) for the shared shell | 2026-10-18 | Current |
| [0008](0008-karpathy-tokenizer-citation.md) | Karpathy's "Let's build the GPT Tokenizer": citation check | 2026-11-03 | Current |
| [0009](0009-text-sources-tokenization-embeddings.md) | Text sources for tokenization and embedding claims | 2026-11-03 | Current |
| [0010](0010-tied-embeddings-bias-model-numbers.md) | Tied embeddings, bias terms and model numbers: fact-check | 2026-11-03 | Current |
| [0011](0011-positional-encoding-fact-check.md) | Positional-encoding fact-check | 2026-11-04 | Current |
| [0012](0012-multi-head-attention-fact-check.md) | Multi-head attention fact-check | 2026-11-10 | Current |
| [0013](0013-causal-masking-fact-check.md) | Causal masking fact-check | 2026-11-13 | Current |
| [0014](0014-feed-forward-network-fact-check.md) | Feed-forward network fact-check | 2026-11-14 | Current |
| [0015](0015-residuals-and-normalization-fact-check.md) | Residuals and normalization fact-check | 2026-11-17 | Current |
| [0016](0016-model-size-table-check.md) | Model size table check | 2026-11-17 | Current |
| [0017](0017-output-processing-fact-check.md) | Output processing fact-check | 2026-11-19 | Current |
| [0018](0018-encoder-decoder-fact-check.md) | Encoder–decoder fact-check | 2026-11-20 | Current |
| [0019](0019-beyond-language-examples-check.md) | Beyond language: examples check | 2026-11-25 | Current |
| [0020](0020-claude-code-permission-rules.md) | Enforcing the Never list: Claude Code permissions, hooks, sandbox, GitHub | 2026-12-07 | Current |
| [0021](0021-docker-sandboxes.md) | Docker Sandboxes (`sbx`) as isolation for Claude Code | 2026-12-08 | Current |
| [0022](0022-bot-account-merge-block.md) | A bot account that opens PRs but can't merge, on a personal repo | 2026-12-16 | Current |
| [0023](0023-sbx-headless-loop.md) | Docker Sandboxes (`sbx`) for an unattended loop, and the alternatives | 2026-12-16 | Current |
| [0024](0024-link-checker-arm64.md) | A link checker for `dist/` that runs on Arm Linux | 2026-12-18 | Current |
| [0025](0025-claude-stream-json.md) | Claude Code's `stream-json` output for the loop's iterations | 2026-12-24 | Current |
| [0026](0026-tsconfig-path-alias.md) | A `@/` path alias across Astro, Vitest, Playwright and TypeScript 6 | 2026-12-24 | Current |
