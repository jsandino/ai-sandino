#!/usr/bin/env bash
#
# sandbox.sh — build the sbx template the Stage 2 loop runs in. Called by
# `make sandbox`. Run it once, then again only when the toolchain changes
# (.nvmrc, the Playwright version, or an sbx upgrade).
# Rationale: docs/decisions/0023-stage-2-loop-design.md; setup and checks:
# docs/development.md#sandbox-template.
#
# This script runs on the host and only issues sbx commands. Everything it
# installs runs inside a throwaway microVM:
#
#   1. Creates the build sandbox (clone mode) from the pinned Claude kit, and
#      allows it, and only it, the hosts needed to install the toolchain.
#   2. As agent: installs Node (major version from .nvmrc, checksum
#      verified) under /home/agent/.local/node, then `make ci`.
#   3. As root, the only root steps: links node/npm/npx into
#      /usr/local/bin; installs Chromium's system libraries (playwright
#      install-deps, which runs apt-get); deletes agent's passwordless sudo
#      rule and removes agent from the sudo and docker groups.
#   4. As agent: `make browsers`, Playwright's full Chromium (Lighthouse),
#      then `make build`, `make test-e2e` and `make lighthouse` must pass.
#   5. Checks agent can't become root (no groups beyond its own, sudo
#      refused, Docker denied), then saves the template.
#   6. Creates a check sandbox from the template in clone mode and checks it
#      starts fresh, has no root route, and `make ci` works through the proxy.
#
# Every agent command runs as -u 1000:1000: sbx's default user also adds
# the sudo and docker groups, whatever /etc/group says.
# On failure the sandboxes are kept for inspection; the message says how to
# look at them and remove them.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# The sbx() wrapper, BASE_KIT, TEMPLATE and AGENT.
# shellcheck source=scripts/sandbox-common.sh
source "$ROOT_DIR/scripts/sandbox-common.sh"

BUILD="ai-sandino-build"
CHECK="ai-sandino-check"
# Allowed for the build sandbox only; the global policy stays deny-all. Each
# one was seen in use (sbx policy log): Node, Debian's apt mirror (plain HTTP;
# apt verifies package signatures), and Playwright's CDN, which redirects to
# Google's Chrome for Testing bucket, allowed for that path only.
BUILD_HOSTS="nodejs.org:443,deb.debian.org:80,cdn.playwright.dev:443"
CHROMIUM_HOST="storage.googleapis.com"
CHROMIUM_PATH="/chrome-for-testing-public/**"

fail() {
  local sandbox="$1" title="$2"
  cat >&2 <<MSG

SANDBOX: $title
  Rule: the template is saved only when every step and check passes.
  Look: sbx policy log $sandbox    (blocked hosts)
        sbx exec -it -u $AGENT $sandbox bash
  Fix:  the cause above, then remove the sandboxes and re-run:
        sbx rm --force $BUILD $CHECK; make sandbox
MSG
  exit 1
}

# --- Preconditions -----------------------------------------------------------

if ! command -v sbx >/dev/null; then
  cat >&2 <<'MSG'
SANDBOX: sbx NOT FOUND
  Rule: the loop's template is built with Docker Sandboxes.
  Fix:  install it as described in docs/prerequisites.md (Stage 2 loop only)
MSG
  exit 1
fi

# Read the whole JSON report first: piping the text report into `grep -q`
# under pipefail fails when grep exits early, even on a match.
diagnose_json="$(sbx diagnose --json 2>/dev/null || true)"
if ! node -e '
  const report = JSON.parse(require("fs").readFileSync(0, "utf8"));
  const ok = report.checks.some((c) => c.id === "authentication" && c.status === "pass");
  process.exit(ok ? 0 : 1);
' <<<"$diagnose_json" 2>/dev/null; then
  cat >&2 <<'MSG'
SANDBOX: NOT SIGNED IN TO DOCKER
  Rule: sbx needs a Docker sign-in to create sandboxes.
  Fix:  sbx login, then re-run: make sandbox
MSG
  exit 1
fi

sandboxes="$(sbx ls 2>/dev/null || true)"
for name in "$BUILD" "$CHECK"; do
  if grep -qw "$name" <<<"$sandboxes"; then
    cat >&2 <<MSG
SANDBOX: $name ALREADY EXISTS
  Rule: each build starts from a fresh sandbox.
  Fix:  sbx rm --force $name, then re-run: make sandbox
MSG
    exit 1
  fi
done

NODE_MAJOR="$(tr -d 'v \n' < .nvmrc)"
HOST_HEAD="$(git rev-parse HEAD)"

# --- 1. Build sandbox --------------------------------------------------------

echo "==> Creating $BUILD from the pinned Claude kit (clone mode)"
sbx create --no-progress --clone --name "$BUILD" "$BASE_KIT" . \
  || fail "$BUILD" "COULD NOT CREATE $BUILD"
sbx policy allow network --sandbox "$BUILD" "$BUILD_HOSTS" \
  || fail "$BUILD" "COULD NOT ALLOW THE BUILD HOSTS"
sbx policy allow network --sandbox "$BUILD" "$CHROMIUM_HOST" \
  --method GET,HEAD --path "$CHROMIUM_PATH" \
  || fail "$BUILD" "COULD NOT ALLOW THE CHROMIUM DOWNLOAD PATH"

echo "==> Locating the clone in $BUILD"
WORKDIR="$(sbx exec --no-progress -u "$AGENT" "$BUILD" git rev-parse --show-toplevel)" \
  || fail "$BUILD" "COULD NOT LOCATE THE CLONE IN $BUILD"
echo "    clone (inside the VM, separate from your Mac's copy): $WORKDIR"

as_agent() { sbx exec --no-progress -u "$AGENT" -w "$WORKDIR" "$1" sh -c "$2"; }
as_root() { sbx exec --no-progress -u root -w "$WORKDIR" "$BUILD" sh -c "$1"; }

# --- 2. Node and dependencies (agent) ----------------------------------------

echo "==> Installing Node $NODE_MAJOR.x (agent)"
as_agent "$BUILD" "set -eu
  case \$(uname -m) in aarch64) arch=arm64 ;; x86_64) arch=x64 ;; *) echo unsupported; exit 1 ;; esac
  base=https://nodejs.org/dist/latest-v$NODE_MAJOR.x
  tmp=\$(mktemp -d); cd \"\$tmp\"
  curl -fsSLO --retry 5 --retry-all-errors --retry-delay 3 \"\$base/SHASUMS256.txt\"
  file=\$(grep -o \"node-v[0-9.]*-linux-\$arch.tar.gz\" SHASUMS256.txt | head -1)
  curl -fsSLO --retry 5 --retry-all-errors --retry-delay 3 \"\$base/\$file\"
  grep \" \$file\\\$\" SHASUMS256.txt | sha256sum -c -
  mkdir -p /home/agent/.local/node
  tar -xzf \"\$file\" -C /home/agent/.local/node --strip-components=1
  rm -rf \"\$tmp\"" \
  || fail "$BUILD" "NODE INSTALL FAILED"

# --- 3. Root steps -----------------------------------------------------------

echo "==> Linking node, npm and npx into /usr/local/bin (root)"
as_root "ln -sf /home/agent/.local/node/bin/node /home/agent/.local/node/bin/npm /home/agent/.local/node/bin/npx /usr/local/bin/" \
  || fail "$BUILD" "COULD NOT LINK NODE"

echo "==> make ci (agent)"
as_agent "$BUILD" "make ci" || fail "$BUILD" "make ci FAILED"

echo "==> Installing Chromium's system libraries (root, apt-get)"
as_root "node_modules/.bin/playwright install-deps chromium" \
  || fail "$BUILD" "CHROMIUM SYSTEM LIBRARIES FAILED"

echo "==> Removing agent's root routes (root)"
as_root "rm /etc/sudoers.d/agent && gpasswd -d agent sudo && gpasswd -d agent docker" \
  || fail "$BUILD" "COULD NOT REMOVE SUDO AND DOCKER ACCESS"

# --- 4. Browsers and smoke tests (agent) -------------------------------------

echo "==> make browsers, and full Chromium for Lighthouse (agent)"
as_agent "$BUILD" "make browsers && node_modules/.bin/playwright install chromium" \
  || fail "$BUILD" "BROWSER INSTALL FAILED"

echo "==> Smoke tests: make build, make test-e2e, make lighthouse (agent)"
as_agent "$BUILD" "set -e
  export CHROME_PATH=\$(node -e \"console.log(require('@playwright/test').chromium.executablePath())\")
  make build && make test-e2e && make lighthouse" \
  || fail "$BUILD" "SMOKE TESTS FAILED"

# --- 5. No root route, then save ---------------------------------------------

no_root_route() {
  as_agent "$1" "set -u
    groups=\$(id -nG)
    [ \"\$groups\" = agent ] || { echo \"extra groups: \$groups\"; exit 1; }
    if sudo -n true 2>/dev/null; then echo 'sudo still works'; exit 1; fi
    if docker ps >/dev/null 2>&1; then echo 'docker still reachable'; exit 1; fi
    echo 'no root route: groups=agent, sudo refused, docker denied'"
}

echo "==> Checking agent can't become root"
no_root_route "$BUILD" || fail "$BUILD" "AGENT CAN STILL BECOME ROOT"

echo "==> Saving $TEMPLATE"
sbx stop "$BUILD" || fail "$BUILD" "COULD NOT STOP $BUILD"
if grep -q "${TEMPLATE%%:*}" <<<"$(sbx template ls 2>/dev/null || true)"; then
  sbx template rm --force "$TEMPLATE" || fail "$BUILD" "COULD NOT REMOVE THE OLD $TEMPLATE"
fi
sbx template save "$BUILD" "$TEMPLATE" || fail "$BUILD" "COULD NOT SAVE $TEMPLATE"
sbx rm --force "$BUILD"

# --- 6. Check a sandbox made from the template ---------------------------------

# Created exactly as a loop run creates its sandbox: the pinned kit, the
# template and the denied kit hosts.
deny_args=()
for h in "${DENY_HOSTS[@]}"; do deny_args+=(--deny-network "$h"); done
echo "==> Creating $CHECK from $TEMPLATE (clone mode, as a loop run does)"
sbx create --no-progress --clone --name "$CHECK" "${deny_args[@]}" -t "$TEMPLATE" "$BASE_KIT" . \
  || fail "$CHECK" "COULD NOT CREATE $CHECK FROM $TEMPLATE"
echo "==> Locating the clone in $CHECK"
WORKDIR="$(sbx exec --no-progress -u "$AGENT" "$CHECK" git rev-parse --show-toplevel)" \
  || fail "$CHECK" "COULD NOT LOCATE THE CLONE IN $CHECK"
echo "    clone (inside the VM, separate from your Mac's copy): $WORKDIR"

check_failed() {
  sbx template rm --force "$TEMPLATE" >/dev/null 2>&1 || true
  fail "$CHECK" "$1 (template removed)"
}

bash "$ROOT_DIR/scripts/sandbox-check.sh" --in "$CHECK" "$WORKDIR" \
  || check_failed "THE BOUNDARY CHECKS FAILED IN A NEW SANDBOX"

as_agent "$CHECK" "set -eu
  [ \"\$HOME\" = /home/agent ] || { echo \"HOME is \$HOME\"; exit 1; }
  node --version | grep -q '^v$NODE_MAJOR\\.' || { echo \"node \$(node --version)\"; exit 1; }
  claude --version
  [ ! -d node_modules ] || { echo 'clone is not fresh: node_modules exists'; exit 1; }
  [ -z \"\$(git status --porcelain)\" ] || { echo 'clone is not clean'; exit 1; }
  echo \"clone HEAD \$(git rev-parse HEAD), host HEAD $HOST_HEAD\"
  make ci" \
  || check_failed "TEMPLATE CHECK FAILED"

sbx rm --force "$CHECK"
# sbx keeps a copy of each removed sandbox's branches; these hold nothing.
for name in "$BUILD" "$CHECK"; do
  git for-each-ref --format='%(refname)' "refs/sandboxes/$name" |
    while read -r ref; do git update-ref -d "$ref"; done
done
echo "==> Done: $TEMPLATE is ready for make loop"
