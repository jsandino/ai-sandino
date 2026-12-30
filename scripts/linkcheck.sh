#!/usr/bin/env bash
#
# linkcheck.sh — check INTERNAL links and #anchors. Called by `make linkcheck`.
#
#   1. Built site:  linkinator checks every link and anchor in dist/.
#   2. Markdown:    remark-validate-links checks the repo's docs.
#
# External links are never checked: they fail for reasons unrelated to the
# change under review (outages, rate limits), which would make this check
# noisy. Rationale: docs/decisions/0010-ci-checks-and-gates.md; the dist/
# checker: docs/decisions/0024-linkinator-for-dist-links.md.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"
BIN="$ROOT_DIR/node_modules/.bin"

# Markdown checked for links. The guide source (src/content/) is excluded:
# it is print-only, and its cross-file links are rewritten by the PDF build.
MARKDOWN=(README.md CLAUDE.md docs research)

if [[ ! -d dist ]]; then
  cat >&2 <<'MSG'
LINK CHECK: dist/ NOT FOUND
  Rule: links are checked in the built site, so it must be built first.
  Fix:  make build && make linkcheck
MSG
  exit 1
fi

status=0

# linkinator serves dist/ on a temporary local server and checks every page in
# it (the glob), not only those reachable from the home page:
#   --clean-urls       /<slug> resolves to <slug>.html, as in production
#                      (docs/decisions/0014-file-format-no-trailing-slash.md)
#   --check-fragments  same-page and cross-page #id links must exist
#   --skip             anything not on the local server (external links) is
#                      skipped without a network call. The server listens
#                      on 127.0.0.1, not localhost: a localhost pattern skips
#                      every page and passes on 0 links.
pages="$(find dist -name '*.html' | wc -l | tr -d ' ')"
echo "Checking links and anchors in dist/ ($pages pages) ..."

# A page with sub-pages is built as <slug>.html beside a <slug>/ folder
# (/transformers and /transformers/<page>, ADR 0030). Cloudflare Pages
# serves the file at /<slug>; linkinator's server picks the folder and
# 404s. So check a copy of dist/ where each such page is also the folder's
# index.html: /<slug> then resolves to the same page, as in production.
site="$(mktemp -d)"
trap 'rm -rf "$site"' EXIT
cp -R dist/. "$site"
find "$site" -name '*.html' | while read -r page; do
  dir="${page%.html}"
  if [[ -d "$dir" && ! -e "$dir/index.html" ]]; then cp "$page" "$dir/index.html"; fi
done

if out="$("$BIN/linkinator" "**/*.html" --server-root "$site" \
  --clean-urls --check-fragments --skip '^(?!http://127\.0\.0\.1)' \
  --verbosity error 2>&1)"; then
  linkinator_ok=1
else
  linkinator_ok=0
fi
echo "$out"

# A pass that checked nothing proves nothing: fail unless linkinator reports
# scanning at least one link.
scanned="$(grep -oE '[Ss]canned [0-9]+ links' <<<"$out" | grep -oE '[0-9]+' | tail -1 || true)"
if [[ "$linkinator_ok" == 1 && "${scanned:-0}" -eq 0 ]]; then
  status=1
  cat >&2 <<'MSG'

NO LINKS CHECKED IN THE BUILT SITE
  Rule: the link check must scan at least one link, or a pass means nothing
        (a skip pattern or glob that matches no page passes vacuously).
  Fix:  check the glob, --server-root and --skip pattern in
        scripts/linkcheck.sh against docs/decisions/0024-linkinator-for-dist-links.md,
        then re-run: make linkcheck
MSG
elif [[ "$linkinator_ok" == 0 ]]; then
  status=1
  cat >&2 <<'MSG'

BROKEN LINK IN THE BUILT SITE
  Rule: every internal link and #anchor in dist/ must resolve, so visitors
        never hit a 404 or a dead jump link.
  Fix:  find the page and link reported above, then correct the href or add
        the missing page / id in src/. Rebuild and re-run: make build && make linkcheck
MSG
fi

echo "Checking links and anchors in Markdown: ${MARKDOWN[*]} ..."
if ! "$BIN/remark" "${MARKDOWN[@]}" --quiet --frail --no-stdout; then
  status=1
  cat >&2 <<'MSG'

BROKEN LINK IN THE DOCS
  Rule: every relative link and #heading anchor in the repo's Markdown must
        resolve. CLAUDE.md and docs/ route agents by link, so a broken one
        silently strands the next session.
  Fix:  correct the path or anchor reported above (file:line). Anchors use
        GitHub-style heading slugs, e.g. "## Where to look" -> #where-to-look.
MSG
fi

exit "$status"
