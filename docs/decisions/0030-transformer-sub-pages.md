# 0030 — Nest the Transformers explainers under the hub's URL

- **Status:** Accepted
- **Date:** 2026-12-28

---

## Context

The Transformers topic is a hub page and five explainer pages
([phase 005](../roadmap/phase-005.md)). Every route so far is a flat slug
([ADR 0008](0008-flat-urls-and-topics-data.md)), and
[ADR 0027](0027-per-topic-source-folders.md) kept routes flat when it
grouped source files by topic. `/heuristics`, the only page under a topic
so far, is flat too. Five flat explainer slugs would say nothing about
which topic they belong to.

The explainers are built one at a time, so the hub and the series
navigation must show which ones exist. `topics.ts` has one record per
topic, with no room for sub-pages.

A throwaway preview deploy on Cloudflare Pages (2026-12-25, closed PR #67,
pages `route-probe/index.astro` and `route-probe/child.astro`) showed that
nested pages work with the site's `build.format: 'file'` and
`trailingSlash: 'never'`
([ADR 0014](0014-file-format-no-trailing-slash.md)): `/route-probe` and
`/route-probe/child` both answered 200, and the trailing-slash and `.html`
forms answered 308 to the slash-less URLs.

## Decision

The hub's source is `src/pages/transformers/index.astro`, served at
`/transformers`; each explainer is `src/pages/transformers/<page>.astro`,
served at `/transformers/<page>`. The series lives in
`src/data/transformers.ts`, one record per explainer, in reading order:
`slug`, `title`, `parts` (the guide parts it covers) and
`status: 'complete' | 'coming-soon'`. The hub and the series navigation
read it; a coming-soon explainer is shown but not linked. A unit test
checks that every complete explainer has a page (one way: a page may
exist while still coming soon, so it can be built over several PRs).
`/heuristics` stays where it is.

## Alternatives considered

- **Flat slugs (`/transformers-attention`, …):** consistent with ADR 0008,
  but long, and the prefix repeats what nesting says for free.
- **Status in `topics.ts`:** one source for every page, but it would give
  topic records a sub-page shape only one topic uses.
- **Two-way test (complete ⇔ page exists):** as `topics.ts` does, but it
  would stop an explainer from shipping unlinked while it's being built.

## Consequences

- **Positive:** URLs show the series; taking an explainer live is a
  one-line change.
- **Negative:** two URL shapes coexist (flat topics and `/heuristics`,
  nested explainers); a future topic with sub-pages should follow this one.
- **Neutral:** this amends ADR 0008's "flat slugs" and ADR 0027's "routes
  stay flat" for the Transformers topic only; both stay accepted.

## References

- [`architecture.md`](../architecture.md#pages-and-routes)
- The series navigation and diagram colours:
  [`design-system.md`](../design-system.md#transformers-series-navigation)
