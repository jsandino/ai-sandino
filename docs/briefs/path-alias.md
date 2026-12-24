# Brief — Imports through the `@/` alias

- **Status:** Ready
- **Roadmap:** [phase 004](../roadmap/phase-004.md), step 9 (a Stage 2 run)
- **Source:** [ADR 0029](../decisions/0029-path-alias.md) (the alias and
  which imports use it); the ESLint rule below, checked on `main` at
  `e29c459`, where it flags 48 imports in the 22 files listed

## Purpose

Switch every import in `src/` and `tests/` that climbs out of its own
folder (`../`) to the `@/` alias, per ADR 0029, and add the ESLint rule
that keeps it that way. This is a refactor: **the site and its tests
behave exactly as before.** Only import paths and `eslint.config.mjs`
change.

## Rules for this run

- `@/` already resolves everywhere: `tsconfig.json` has
  `"paths": { "@/*": ["./src/*"] }`, and Astro, `astro check`, Vitest,
  Playwright and ESLint read it. **Change no config** other than adding
  the rule to `eslint.config.mjs` (criterion 5).
- Rewrite an import by naming its target from `src/`: in
  `src/components/harness/HarnessGraph.astro`,
  `'../../lib/harness/hub-graph'` becomes `'@/lib/harness/hub-graph'`; in
  `tests/unit/topic-graph.test.ts`, `'../../src/data/topics'` becomes
  `'@/data/topics'`. Keep the rest of the import as it is (names, `type`
  keywords, file extensions, order).
- Leave alone: imports that start with `./`, package imports, and imports
  of `scripts/*.mjs` (e.g. `'../../scripts/loop-state.mjs'`), which stay
  relative because Node runs those files directly.
- Change nothing else in a file: no renames, no reformatting beyond what
  `make format` does, no code or comment changes. Tests change **only in
  their import lines**; no test is added, removed, renamed, skipped or
  edited in any other way.
- Each acceptance criterion is one commit, and leaves every check passing.

## The files

Each file with at least one import to rewrite, and how many:

| Area | Files |
|---|---|
| `src/lib/`, `src/scripts/` | `lib/topic-graph.ts` (1), `scripts/topic-graph.ts` (2), `scripts/harness/graph-card.ts` (1), `scripts/harness/harness-graph.ts` (1), `scripts/harness/heuristics-graph.ts` (1), `scripts/harness/hub-graph.ts` (2) |
| `src/components/`, `src/layouts/`, `src/pages/` | `components/TopicGraph.astro` (3, one in its client `<script>`), `components/harness/HarnessGraph.astro` (4), `components/harness/HeuristicsGraph.astro` (5), `layouts/Base.astro` (3), `pages/404.astro` (1), `pages/harness-engineering.astro` (4), `pages/heuristics.astro` (5), `pages/index.astro` (3) |
| `tests/unit/` | `harness/harness-graph.test.ts` (2), `harness/heuristics-graph.test.ts` (1), `harness/heuristics.test.ts` (2), `index.test.ts` (1), `lib/topic-pages.ts` (1), `topic-graph.test.ts` (3), `topics.test.ts` (1) |
| `tests/e2e/` | `landing.spec.ts` (1) |

Search each area for `'../` before assuming this list is complete.

## Acceptance criteria

- [ ] Every `../` import in `src/lib/` and `src/scripts/` that doesn't
      point at `scripts/*.mjs` uses `@/`.
      → check: `make typecheck`, `make test-unit`, `make build`
- [ ] Every `../` import in `src/components/`, `src/layouts/` and
      `src/pages/`, frontmatter and client `<script>` tags alike, uses
      `@/`. → check: `make typecheck`, `make build`, `make test-e2e`
- [ ] Every `../` import in `tests/unit/` that doesn't point at
      `scripts/*.mjs` uses `@/`. → check: `make test-unit`
- [ ] Every `../` import in `tests/e2e/` uses `@/`.
      → check: `make build`, `make test-e2e`
- [ ] `eslint.config.mjs` ends with this block, added as the last entry
      of the `defineConfig([...])` array, exactly as written:

      ```js
        // Imports that climb out of their folder use the @/ alias (ADR 0029);
        // only scripts/*.mjs, which Node runs directly, stays relative.
        {
          files: ['src/**', 'tests/**'],
          rules: {
            'no-restricted-imports': [
              'error',
              {
                patterns: [
                  {
                    regex: String.raw`^\.\./(?!(?:\.\./)*scripts/.+\.mjs$)`,
                    message:
                      'Import from src/ through @/ (ADR 0029); only scripts/*.mjs stays relative.',
                  },
                ],
              },
            ],
          },
        },
      ```

      It reports no problems, which also shows criteria 1 to 4 missed
      nothing. → check: `make lint`

## Human review

- The diff changes only import lines, plus the one block in
  `eslint.config.mjs`.
