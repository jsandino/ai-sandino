# 0024 — Check links in `dist/` with linkinator

- **Status:** Accepted
- **Date:** 2026-12-18
- **Supersedes:** 0010-ci-checks-and-gates (the `dist/` link checker only)

---

## Context

`make linkcheck` checks internal links and `#anchors` in the built site with
`@untitaker/hyperlink`, chosen in
[`research/0002`](../../research/0002-link-checking.md) and gated in CI by
[ADR 0010](0010-ci-checks-and-gates.md). hyperlink is a Rust binary that
its npm package downloads at install time, and it ships builds only for
macOS, Windows and Intel Linux.

The Stage 2 loop runs in an Arm Linux microVM
([ADR 0023](0023-stage-2-loop-design.md)), because a local `sbx` on Apple
silicon can't run Intel VMs. There, hyperlink's install script fails, so
`make ci` fails and the loop can't build its sandbox template. No release up
to 0.3.2 has an Arm Linux build, and nobody has asked upstream for one
([`research/0024`](../../research/0024-link-checker-arm64.md)).

## Decision

Replace hyperlink with **linkinator** (`^8.1.0`, MIT), a pure-JavaScript
checker that installs from the same locked devDependency on every platform.
The same `make linkcheck` runs on Javier's Mac, in CI and in the sandbox.

`scripts/linkcheck.sh` serves `dist/` on linkinator's temporary local server
(`--server-root dist`) and checks **every** `.html` file in it (the glob
`**/*.html`, relative to the server root), not just the pages reachable
from the home page, so coverage matches hyperlink's. It runs with:

- `--check-fragments`, so same-page and cross-page `#id` links must resolve;
- `--clean-urls`, so `/slug` resolves to `slug.html`, as it does in
  production ([ADR 0014](0014-file-format-no-trailing-slash.md)). The copy
  of each page to `<slug>/index.html`, a workaround for hyperlink, goes;
- `--skip '^(?!http://127\.0\.0\.1)'`, so every URL not on the local
  server (`127.0.0.1`) is skipped without a network call. External links,
  and the site's own absolute `https://ai.sandino.ca/…` URLs, stay
  unchecked, as before.

The Markdown half of `make linkcheck` (`remark-validate-links`) is
unchanged.

## Alternatives considered

- **Build hyperlink from source in the sandbox:** it needs a Rust toolchain
  in the image and a sandbox-only install path in `scripts/deps.sh`, so the
  loop and CI would no longer run the same commands.
- **Skip the `dist/` check inside the sandbox:** the loop would lose a check
  CI enforces, and only learn of a broken link from CI.
- **check-html-links:** pure JavaScript, but no release since 2022.
- **lychee:** checks fragments offline, but has no npm distribution, which
  breaks the one pinned devDependency route
  ([`research/0002`](../../research/0002-link-checking.md)).
- **Wait for an Arm Linux build of hyperlink:** out of our hands, with no
  upstream request open.

## Consequences

- **Positive:**
  - One link checker on every platform the project runs on, the sandbox
    included.
  - Clean URLs are resolved the way production serves them, so the copy
    workaround goes.
  - No install script to allow in `package.json`.
- **Negative:**
  - Fragment checks see only server-rendered HTML, so ids added by scripts
    are missed. That's acceptable for a static site.
  - Its exit code on failure isn't documented, so the verification below
    is what we rely on.
- **Neutral:**
  - The error output looks different. CI gates on the exit code, not the
    text.
  - linkinator also checks references to images, CSS and scripts.

**Verified on Javier's Mac** before committing, on the current site (4
pages, 16 internal links and assets): the site passes; a valid cross-page
anchor passes; a broken internal link, a broken cross-page anchor and a
broken same-page anchor each fail with exit 1; an external link is skipped.
The first attempt used the pattern from
[`research/0024`](../../research/0024-link-checker-arm64.md),
`^(?!http://localhost)`, and passed while scanning **0 links**, because the
server runs on `127.0.0.1` and every page was skipped. A pass on zero links
proves nothing, so the check prints the page count before it runs and
**fails if linkinator reports scanning 0 links**. That guard was tested
by restoring the `localhost` pattern: the run failed with "NO LINKS
CHECKED IN THE BUILT SITE".

## References

[`research/0024`](../../research/0024-link-checker-arm64.md),
[`research/0002`](../../research/0002-link-checking.md),
[ADR 0010](0010-ci-checks-and-gates.md),
[ADR 0014](0014-file-format-no-trailing-slash.md),
[ADR 0023](0023-stage-2-loop-design.md); linkinator:
<https://github.com/JustinBeckwith/linkinator>.
