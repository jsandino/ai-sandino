# 0027 — Group topic-specific source in per-topic folders

- **Status:** Accepted
- **Date:** 2026-12-22

---

## Context

`src/components/`, `src/lib/`, `src/scripts/` and `src/styles/` are flat.
They hold two kinds of file side by side: files every page uses (the
header, footer, backdrop, landing graph) and files only the Harness
Engineering and Heuristics pages use (their graphs, the hub-graph layout
and animation, the part and heuristic card). The tests in `tests/unit/` and
`tests/e2e/` are flat in the same way.

The Transformer pages come next: a hub page and five explainer pages, with
a pipeline diagram, matrix and stepper visuals and a series navigation.
They will add roughly 15 to 25 files. In flat folders, nothing would show
which topic a file belongs to, or whether a change to it can affect
another topic's pages.

## Decision

Keep the layer folders, and put each topic's files in a folder named after
the topic inside each layer. The harness topic's folder is `harness/`
(covering both the Harness Engineering and the Heuristics pages):

```
src/components/          shared components
src/components/harness/  the harness topic's components
src/lib/harness/, src/scripts/harness/, src/styles/harness/   (same pattern)
tests/unit/harness/, tests/e2e/harness/                       (tests mirror src)
```

Shared files stay at the root of their layer. A file starts in its topic's
folder and moves to the root only when a second topic imports it; the
change that adds the second use makes the move. `src/pages/` is not split:
routes stay flat ([ADR 0008](0008-flat-urls-and-topics-data.md)).
`src/content/` is already one folder per guide and is unchanged.

## Alternatives considered

- **Keep the flat folders:** no moves now, but topic files mix with shared
  ones, and the mix grows with every topic.
- **One folder per topic holding every layer**
  (`src/topics/harness/{components,lib,scripts}`): keeps a topic in one
  place, but breaks the "directory = role" layout that
  [`architecture.md`](../architecture.md#repository-layout) describes and
  that pages, tests and docs navigate by.
- **Decide shared versus topic by guessing future reuse:** files guessed
  to be shared would sit at the root with one user; moving on the second
  real use keeps the root honest.

## Consequences

- **Positive:** a file's folder says which topic owns it; a topic's work
  stays inside its own folders and the shared root.
- **Negative:** one-off cost of moving the harness files and their tests and
  fixing imports; a file reused by a second topic has to move, with its
  imports.
- **Neutral:** the folder name is the topic's short name, not its slug
  (`harness`, not `harness-engineering`).

## References

- [ADR 0008](0008-flat-urls-and-topics-data.md): flat routes, unchanged
- [`architecture.md`](../architecture.md#repository-layout)
