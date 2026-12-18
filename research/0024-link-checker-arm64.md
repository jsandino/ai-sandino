# 0024 — A link checker for `dist/` that runs on Arm Linux

- **Date:** 2026-12-18
- **Status:** Current
- **Question:** Which npm-installable tool can replace `@untitaker/hyperlink` for internal links and `#anchors` in `dist/`, and install from the same pinned devDependency on Linux arm64 (the Stage 2 sandbox), Linux x64 (CI) and macOS arm64? Follows up [`0002`](0002-link-checking.md).

---

**Bottom line:** Use `linkinator` 8.1.0. It's pure JavaScript with no native dependencies, so it installs everywhere. It serves the folder on a temporary local server, and `--clean-urls` resolves `/slug` to `slug.html`, so the copy to `<slug>/index.html` in `scripts/linkcheck.sh` can go. `--check-fragments` checks same-page and cross-page `#id` links.

**Recommendation:**
- Pin it exactly: `linkinator@8.1.0`, as a devDependency. It needs Node 22 or later, and the project uses 24.
- Command:
  `linkinator dist --recurse --check-fragments --clean-urls --skip '^(?!http://localhost)' --verbosity error`
  - Check that `--recurse` crawls every page from a local path. If it doesn't, pass the pages as a glob (`'dist/**/*.html'`).
  - The `--skip` negative lookahead is the README's documented "internal only" pattern. The local server's URLs start with `http://localhost:<port>`, so every external URL is skipped without a network call.
- Prove it with deliberate failures: a broken link and a broken anchor must each fail the run, and an external link must be skipped. That guards against a skip pattern that silently skips everything.
- Fallback: build hyperlink 0.3.2 from source with cargo inside the VM. It needs a Rust toolchain and breaks the "one pinned devDependency" route.

**Key findings:**

*linkinator 8.1.0* (released 2026-08-29, MIT, Node ≥ 22)
- Its dependencies are all JavaScript (undici, htmlparser2, saxes, marked, glob, meow, chalk), with no native add-ons, so it runs on Linux arm64 and x64 and on macOS. (source: https://registry.npmjs.org/linkinator/8.1.0, confidence: high)
- It's actively maintained: 8.0.0 on 21 July, then 8.0.1 to 8.0.4, then 8.1.0. 8.0.2 allows skipping client-side fragment validation, and 8.1.0 recognizes top-of-document fragments. (source: https://github.com/JustinBeckwith/linkinator/releases, confidence: high)
- For a local path, it starts a temporary static server on a random high port. `--check-fragments` checks each `#frag` against the target page's server-rendered HTML and marks a missing one as broken. Same-page fragments are validated since v7.6.0. (source: https://github.com/JustinBeckwith/linkinator, confidence: high)
- With `--clean-urls`, when a path doesn't exist the server tries `path + ".html"` and serves it with a 200, with no redirect. A directory path without a trailing slash gets a 301. (source: https://raw.githubusercontent.com/JustinBeckwith/linkinator/main/src/server.ts, confidence: high)
- External links are skipped with repeatable `--skip` regexes. The README's internal-only example is `--skip '^(?!http://jbeckwith.com)'`. (source: https://raw.githubusercontent.com/JustinBeckwith/linkinator/main/README.md, confidence: high)
- The API reports `passed: false` if any link is `BROKEN`; `SKIPPED` and `OK` don't fail. The CLI is believed to exit 1 on failure, but the README doesn't document exit codes. (source: https://raw.githubusercontent.com/JustinBeckwith/linkinator/main/src/index.ts, confidence: medium for the CLI exit code)
- Performance on about 50 local pages should be a few seconds at most (no network, concurrency 100). (confidence: medium, untested)

*hyperlink 0.3.2*
- Releases 0.3.0 to 0.3.2 ship only `aarch64-apple-darwin`, `x86_64-apple-darwin`, `x86_64-pc-windows-msvc` and `x86_64-unknown-linux-gnu`. There's no `aarch64` Linux build and no open issue or PR asking for one; the only arm64 issue, #140, is about macOS and is closed. Only a cargo build from source would work. (sources: https://github.com/untitaker/hyperlink/releases, https://github.com/untitaker/hyperlink/issues?q=aarch64+OR+arm64+linux, confidence: high)

*Others*
- **check-html-links** (Modern Web): pure JavaScript and MIT, but its latest version, 0.2.4, is from 2022-08-24, with no release in about four years. Its handling of `/slug` and anchors couldn't be checked, because its README wouldn't load. Not recommended. (source: https://registry.npmjs.org/check-html-links, confidence: high for the version and date, low for the features)
- **lychee:** still no npm distribution (`lychee-bin` returns 404, and `lychee` is an unrelated package, as [`0002`](0002-link-checking.md) noted). It's binary-only, from GitHub releases, cargo or system packages, so it fails the "same pinned devDependency" requirement. (confidence: medium)
- **html-validate:** checks single documents, such as duplicate ids and same-document `#id` references. It has no cross-page link or anchor check, so it can't replace hyperlink. (confidence: low to medium, from general knowledge, not re-checked)

**Caveats:** These need a hands-on test:
- that `--recurse` from a local path reaches every page (compare against the page count);
- that the skip regex matches `http://localhost:<port>` URLs and doesn't skip internal links;
- that cross-page `/slug#id` and same-page `#id` links work, and that a broken anchor fails the run;
- that the CLI exits non-zero on a broken link (prove it with a fixture before relying on it);
- that root-relative links like `/slug` resolve against the served root when the path given is `dist` (`--server-root` exists if not).

Two limits are known:
- Fragment checks see only server-rendered HTML, so ids injected by scripts are missed. That's acceptable for a static Astro site.
- The `<slug>/index.html` copy layout isn't needed with `--clean-urls`.

The researcher didn't run any of these tools.

**Verification note (added 2026-12-18, before commit):** the recommended
`--skip '^(?!http://localhost)'` is wrong for linkinator 8.1.0. Its local
server listens on `127.0.0.1` (`STATIC_SERVER_HOST` in its source), so the
pattern skipped every page and the run passed after scanning 0 links. The
working pattern is `^(?!http://127\.0\.0\.1)`. Also, with `--server-root`,
globs are relative to the server root (`**/*.html`, not `dist/**/*.html`).
See [ADR 0024](../docs/decisions/0024-linkinator-for-dist-links.md).
