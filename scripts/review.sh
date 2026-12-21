#!/usr/bin/env bash
#
# review.sh — check out a PR, build it and serve the built site locally, to
# review a Stage 2 loop PR: the bot's PRs come from its fork, so Cloudflare
# builds them no preview (docs/decisions/0025-stage-2-spike-results.md).
# Called by `make review PR=<n>`. Works for any PR.
#
#   1. Checks PR is a number, the working tree is clean (switching branches
#      must not mix up or lose work) and the PR exists.
#   2. `gh pr checkout <n>`: a local branch tracking the PR's head, fork
#      included. The branch is kept afterwards, so a re-review only updates
#      it; remove it with `git branch -D <name>` when done.
#   3. `make ci` (the PR may change dependencies) and `make build`.
#   4. Serves dist/ with `astro preview`, as the end-to-end tests do, until
#      you press Enter; then stops the server, switches back to the branch
#      you started on and runs `make ci` there, so your dependencies match
#      it again.
#
# Enter, not Ctrl-C: Ctrl-C interrupts every process in the terminal's
# foreground group, `make` included, which aborts while the restore is
# still running. Ctrl-C still works as an emergency stop, without the
# restore, and says what to run instead.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"
PORT="${PORT:-4321}"

PR="${1:-}"
if [[ ! "$PR" =~ ^[0-9]+$ ]]; then
  cat >&2 <<'MSG'
REVIEW: NO PR NUMBER
  Rule: name the PR to review by its number.
  Fix:  make review PR=<n>
MSG
  exit 1
fi

if [[ -n "$(git status --porcelain)" ]]; then
  cat >&2 <<'MSG'
REVIEW: UNCOMMITTED CHANGES
  Rule: reviewing switches branches, so the working tree must be clean and
        no work is carried across or lost.
  Fix:  commit or set aside your changes, then re-run: make review PR=<n>
MSG
  exit 1
fi

if ! title="$(gh pr view "$PR" --json title --jq .title 2>/dev/null)"; then
  cat >&2 <<MSG
REVIEW: PR #$PR NOT FOUND
  Rule: the PR must exist in this repo, and gh must be signed in.
  Fix:  check the number (gh pr list), or sign in: gh auth login
MSG
  exit 1
fi

START="$(git branch --show-current)"
SERVER=""

stop_server() {
  if [[ -n "$SERVER" ]]; then
    kill "$SERVER" 2>/dev/null || true
    wait "$SERVER" 2>/dev/null || true
    SERVER=""
  fi
}

back() {
  stop_server
  echo
  echo "==> Back to $START (make ci)"
  if git switch --quiet "$START" && make ci >/dev/null 2>&1; then
    echo "==> Done: on $START, dependencies restored"
  else
    echo "REVIEW: could not restore $START; run: git switch $START && make ci" >&2
  fi
}

interrupted() {
  trap - EXIT
  stop_server
  cat >&2 <<MSG

REVIEW: INTERRUPTED (Ctrl-C), so $START was not restored.
  Run: git switch $START && make ci
  (Next time, press Enter to stop: it restores $START for you.)
MSG
  exit 130
}

echo "==> Checking out PR #$PR: $title"
gh pr checkout "$PR"
trap back EXIT
trap interrupted INT

echo "==> make ci, make build"
make ci >/dev/null
make build >/dev/null

"$ROOT_DIR/node_modules/.bin/astro" preview --port "$PORT" --ignore-lock &
SERVER=$!
sleep 2
if ! kill -0 "$SERVER" 2>/dev/null; then
  SERVER=""
  echo "REVIEW: the preview server didn't start (is port $PORT in use? try PORT=<n>)" >&2
  exit 1
fi
echo
echo "==> Serving PR #$PR at http://localhost:$PORT"
echo "    Press Enter to stop and return to $START."
read -r _
