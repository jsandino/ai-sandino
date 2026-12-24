# 0029 — Import from `src/` through a `@/` path alias

- **Status:** Accepted
- **Date:** 2026-12-24

---

## Context

Imports in `src/` and `tests/` are relative. Of 54, 33 climb two or more
levels (`'../../lib/harness/hub-graph'`, `'../../../src/data/topics'`).
The per-topic folders ([ADR 0027](0027-per-topic-source-folders.md))
added a level, and the Transformer pages will add more files at the same
depth. A relative path says where a file sits *relative to the importer*,
so moving either file breaks it, and reading one means counting `../`.

Every tool that reads these files has to resolve the same import the
same way: Astro and its Vite build (frontmatter, client `<script>` tags,
bundled TypeScript), `astro check`, Vitest (through Astro's
`getViteConfig()`), Playwright, which transpiles the e2e specs itself,
and ESLint. `vitest.config.ts` and `playwright.config.ts` are gate files
the Stage 2 loop can't change, so a mechanism that needs them changed
would have to land before any loop run. Some files are run by plain Node,
not a bundler: `scripts/*.mjs`, which the unit tests also import.

## Decision

Add `"paths": { "@/*": ["./src/*"] }` to `compilerOptions` in
`tsconfig.json`, with no `baseUrl` (deprecated in TypeScript 6, which
[ADR 0011](0011-pin-typescript-6.md) pins). An import in `src/` or
`tests/` that climbs out of its own folder (`../`) uses `@/` instead;
imports of siblings and of the importer's subfolders stay relative
(`./foo`, `./harness/foo`). Imports of `scripts/*.mjs` stay relative,
because Node doesn't read `paths`. A check in a throwaway worktree
(2026-12-24) found no other config needed: with seven imports switched to
`@/` (`.astro` frontmatter, a client `<script>`, bundled client
TypeScript, a unit test, an e2e spec), `make typecheck`, `make lint`,
`make test-unit`, `make build` and `make test-e2e` all passed.

## Alternatives considered

- **Node's subpath imports (`"imports": { "#src/*": … }` in
  `package.json`):** one mechanism that would also cover `scripts/*.mjs`,
  but the `#` style is uncommon in Astro projects, and support in
  Playwright and `astro check` is unverified. Nothing in `scripts/`
  imports deeply enough to need an alias.
- **`~/` as the prefix:** works the same; `@/` is the more common
  convention in Astro and Vite projects.
- **Converting every relative import, siblings included:** `./foo` already
  says "next to me" more clearly than `@/lib/harness/foo`, and stays
  correct when a folder moves as a whole.
- **Vite's native `resolve.tsconfigPaths` in `astro.config.mjs`:** not
  needed, since Astro's own alias plugin already resolves `paths` for the
  build and for Vitest. That plugin is marked deprecated in favour of
  Vite's option; if a later Astro release drops it and `@/` stops
  resolving, enabling the option is the one-line fix.

## Consequences

- **Positive:** an import names its target from `src/`, so it reads the
  same from any file and survives moving the importer.
- **Negative:** two styles coexist (`@/` going up, `./` going down), and
  `scripts/` stays relative; the rule has to be followed by hand and
  stated where agents read it.
- **Neutral:** aliases in CSS go through Astro's limited handling
  (`@import "…"` and quoted `url("…")` only); no CSS file needs one today.

## References

- [Research 0026](../../research/0026-tsconfig-path-alias.md): how each tool
  reads `paths`, and the alternatives.
- [ADR 0027](0027-per-topic-source-folders.md): the per-topic folders.
