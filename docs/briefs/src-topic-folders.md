# Brief — Per-topic source folders (`harness/`)

- **Status:** Ready
- **Roadmap:** [phase 002](../roadmap/phase-002.md), step 15 (the first
  Stage 2 run)
- **Source:** [ADR 0027](../decisions/0027-per-topic-source-folders.md)
  (the layout and the `harness/` name); the import map of `src/` and
  `tests/` on `main` when this brief was written

## Purpose

Move the harness topic's source files and tests into `harness/` folders
inside each layer, per ADR 0027, so the next topic's files have their own
place. This is a refactor: **the site and its tests behave exactly as
before.** Only file locations, the import paths that point at them, and
`architecture.md` change.

## Rules for this run

- Move every file with `git mv`, so history is kept. To move a file into a
  folder that doesn't exist yet, follow `CLAUDE.md` (*Loop iteration*):
  Write an empty file at the new path, then `git mv -f <old> <new>`.
- When a file moves, update every import that points at it, and the moved
  file's own relative imports (its depth changes). Change nothing else in
  the file: no renames, no reformatting beyond what `make format` does, no
  code or comment changes other than paths.
- Tests move with **only their import paths changed**. No test is added,
  removed, renamed, skipped or edited in any other way.
- Do not move or change: `src/pages/`, `src/content/`, `src/layouts/`,
  `src/data/`, `src/styles/global.css`, or any shared file listed below.
- No user-facing text changes.
- Each acceptance criterion is one commit, and leaves every check passing.

## The moves

Harness files (used only by the Harness Engineering and Heuristics pages):

| From | To |
|---|---|
| `src/lib/harness-graph.ts` | `src/lib/harness/harness-graph.ts` |
| `src/lib/heuristics-graph.ts` | `src/lib/harness/heuristics-graph.ts` |
| `src/lib/heuristics.ts` | `src/lib/harness/heuristics.ts` |
| `src/lib/hub-graph.ts` | `src/lib/harness/hub-graph.ts` |
| `src/scripts/harness-graph.ts` | `src/scripts/harness/harness-graph.ts` |
| `src/scripts/heuristics-graph.ts` | `src/scripts/harness/heuristics-graph.ts` |
| `src/scripts/hub-graph.ts` | `src/scripts/harness/hub-graph.ts` |
| `src/scripts/graph-card.ts` | `src/scripts/harness/graph-card.ts` |
| `src/styles/hub-graph.css` | `src/styles/harness/hub-graph.css` |
| `src/components/HarnessGraph.astro` | `src/components/harness/HarnessGraph.astro` |
| `src/components/HeuristicsGraph.astro` | `src/components/harness/HeuristicsGraph.astro` |
| `tests/unit/harness-graph.test.ts` | `tests/unit/harness/harness-graph.test.ts` |
| `tests/unit/heuristics-graph.test.ts` | `tests/unit/harness/heuristics-graph.test.ts` |
| `tests/unit/heuristics.test.ts` | `tests/unit/harness/heuristics.test.ts` |
| `tests/e2e/harness-engineering.spec.ts` | `tests/e2e/harness/harness-engineering.spec.ts` |
| `tests/e2e/heuristics.spec.ts` | `tests/e2e/harness/heuristics.spec.ts` |

Shared files, which **stay where they are**: `src/components/Backdrop.astro`,
`Footer.astro`, `Header.astro`, `TopicGraph.astro`; `src/lib/spark.ts`
(used by the landing graph and the hub graph) and `src/lib/topic-graph.ts`;
`src/scripts/topic-graph.ts`; every other file in `tests/unit/` and
`tests/e2e/`, including `tests/unit/lib/topic-pages.ts`.

Known importers to update (search for others before assuming this list is
complete): `src/pages/harness-engineering.astro`, `src/pages/heuristics.astro`,
the moved components, the moved `lib` and `scripts` files, and the moved
tests.

## Baseline

On `main` when this brief was written: `make test-unit` reports
**16 test files, 101 tests**, all passing; `make test-e2e` reports
**84 passed**.

## Acceptance criteria

- [ ] The four `src/lib/` files in *The moves* are in `src/lib/harness/`,
      and every import of them is updated. → check: `make typecheck`,
      `make test-unit`
- [ ] The four `src/scripts/` files in *The moves* are in
      `src/scripts/harness/`, and every import of them is updated.
      → check: `make typecheck`, `make build`
- [ ] `hub-graph.css` is in `src/styles/harness/`, and every import of it
      is updated. → check: `make build`
- [ ] `HarnessGraph.astro` and `HeuristicsGraph.astro` are in
      `src/components/harness/`, and every import of them is updated.
      → check: `make typecheck`, `make build`
- [ ] The three unit tests in *The moves* are in `tests/unit/harness/`,
      changed only in their import paths; `make test-unit` reports 16 test
      files and 101 tests, all passing. → check: `make test-unit`
- [ ] The two end-to-end specs in *The moves* are in `tests/e2e/harness/`,
      changed only in their import paths, if any; `make test-e2e` reports
      84 passed. → check: `make test-e2e`
- [ ] `docs/architecture.md` describes the new layout: the *Repository
      layout* table says each layer keeps shared files at its root and a
      topic's files in a folder named after the topic (`harness/`), citing
      ADR 0027; the `src/scripts/` row names `harness/hub-graph.ts`
      instead of `hub-graph.ts`; tests mirror `src/`.
      → check: `make format-check`, `make linkcheck`
- [ ] The shared files listed in *The moves* are unchanged and in place,
      and every change is a move, an import path or `docs/architecture.md`.
      → check: `git diff -M --stat main` lists no shared file, and every
      entry is a rename or a small edit
- [ ] Every CI check passes. → check: `make format-check`, `make lint`,
      `make typecheck`, `make test-unit`, `make build`, `make linkcheck`,
      `make lighthouse`, `make test-e2e`, `make pdf-check`

## Human review

Checked by Javier on the PR, not part of the loop's checklist:

- The `docs/architecture.md` wording.
- The diff holds only the moves in *The moves*, import paths and
  `docs/architecture.md`: `git diff -M main` on the PR branch.

## Open questions

None.

## Out of scope

Any transformer page or `transformers/` folder (phase 004); moving files to
shared on second use (ADR 0027 leaves that to the change that adds the
second use); renaming files or symbols; any change to `src/pages/` routes.
