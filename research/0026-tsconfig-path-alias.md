# 0026 — A `@/` path alias across Astro, Vitest, Playwright and TypeScript 6

- **Date:** 2026-12-24
- **Status:** Current
- **Question:** Does every tool in the chain (Astro 7.5 on Vite 8.4,
  Vitest 5.0 through Astro's `getViteConfig()`, Playwright 1.64,
  TypeScript 6.0 and `astro check`, ESLint 10 with typescript-eslint 8)
  honour `compilerOptions.paths` from `tsconfig.json` with no extra config?
  And would `package.json` `"imports"` (`#src/*`) be a better single
  mechanism, given that `scripts/*.mjs` is also run directly by Node?

---

## Research summary: `@/` path alias in Astro + Vitest + Playwright + TS 6

**Bottom line:** Put `"paths": {"@/*": ["./src/*"]}` in the root tsconfig.json with no `baseUrl`. Astro, `astro check` and Playwright read it with no extra config. Vitest via `getViteConfig()` very likely inherits it too, because Astro's own Vite plugin does the resolving. That last point is the one to verify by running it.

**Recommendation:**

- Add `"compilerOptions": {"paths": {"@/*": ["./src/*"]}}` to tsconfig.json. Keep `extends: astro/tsconfigs/strict`. Do not add `baseUrl`, because it is deprecated in TS 6.
- Use `@/` in code under src/, `.astro` files and tests. Leave the scripts/*.mjs imports relative: `paths` only changes type resolution and never touches Node, so it can't serve files Node runs directly.
- Run `make test-unit` once with an `@/` import in a unit test. If Vitest fails to resolve it, the fix is one line in astro.config.mjs under `vite`: `resolve: { tsconfigPaths: true }` (Vite 8's native option), with no change to vitest.config.ts and no `vite-tsconfig-paths`.
- Don't switch to package.json `"imports"` unless scripts/*.mjs should share aliases (finding 6).

**Key findings:**

1. **Astro.** The docs say aliases go in `compilerOptions.paths`, work "anywhere in the project", and the dev server restarts when tsconfig changes; no limits listed (https://docs.astro.build/en/guides/imports/, high). Astro's own Vite plugin `astro:tsconfig-alias` reads `paths` (and `baseUrl`, falling back to the tsconfig's directory); a second plugin, `astro:tsconfig-alias-css`, handles `@import "..."`, `@import url("...")` and quoted `url("...")`, but not `@use`, `@forward`, `@reference`, `@config` or unquoted `url()` (https://github.com/withastro/astro/blob/main/packages/astro/src/vite-plugin-config-alias/index.ts, high). That fallback is marked `@deprecated`, to be removed once Vite handles it natively. Vite 8 has native `resolve.tsconfigPaths` (default `false`), applied only to files a tsconfig's `include`/`files` matches; CSS needs explicit globs; not in `.less` (https://vite.dev/config/shared-options, high). Unverified: `.astro` frontmatter and client `<script>` tags (medium; the docs say "anywhere").
2. **Vitest.** Astro's testing docs say `getViteConfig()` loads astro.config and applies it, without mentioning aliases (https://docs.astro.build/en/guides/testing/, medium). Inference: it includes Astro's Vite plugins, the alias among them (medium). Fallback: `vite: { resolve: { tsconfigPaths: true } }` in astro.config.mjs.
3. **Playwright.** Supports tsconfig `paths`, relative to the tsconfig file, using the closest tsconfig.json for each imported file; `baseUrl` not required (https://playwright.dev/docs/test-typescript, high). The root tsconfig.json is found for tests/e2e/*.spec.ts, so no config change.
4. **TypeScript 6.** `baseUrl` is deprecated in 6.0 and removed in 7.0. `paths` without `baseUrl` has worked since TS 4.1, resolving relative to the declaring tsconfig; targets need an explicit `./` prefix (https://www.typescriptlang.org/docs/handbook/modules/reference.html, high). Missing `./` gives TS5090 (medium). `astro check` uses TS's language tooling, so it should honour `paths` (medium).
5. **ESLint.** Nothing to configure unless an import-resolution rule (e.g. `import/no-unresolved`) is in use; typescript-eslint uses the TS program (low to medium).
6. **package.json `"imports"` (`#src/*`).** Node-native; keys start with `#` (and `#/` since Node 24.14/25.4); package-internal, so it would cover scripts/*.mjs run by Node (https://nodejs.org/api/packages.html#subpath-imports, high). The TS docs recommend `"imports"` over `paths` for convenience aliases, since `paths` doesn't affect emit (high). TS resolves it under `bundler` resolution, which Astro's preset uses (medium). Vite supports `#` imports (medium); Playwright and `astro check` unverified (low). Cost: the `#` style is less common in Astro projects, and Node needs extension handling. A `paths` alias for src/ is the lower-risk choice.
7. **Pitfalls.** `baseUrl` triggers TS5101 under TS 6; don't copy older tutorials. Forgetting `./` gives TS5090. Restart the dev server after editing `paths`. Aliased CSS imports go through the limited handling above. Aliases never apply to files run by plain Node (scripts/*.mjs, config files, tools/).

**Caveats (verify by running):** `make typecheck` with an `@/` import in a .astro file; `make test-unit` with one in a unit test; `make build` with one in a client `<script>`; `make test-e2e` if a spec uses one. Which Vite version added `resolve.tsconfigPaths` comes from a secondary source (low to medium). Astro's alias plugin may change or disappear, since it is deprecated.
