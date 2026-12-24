#!/usr/bin/env bash
#
# review.sh — check out a PR, build it and serve the built site locally, to
# review a Stage 2 loop PR: the bot's PRs come from its fork, so Cloudflare
# builds them no preview (docs/decisions/0025-stage-2-spike-results.md).
# Called by `make review PR=<n>`. Works for any open PR.
#
#   1. Checks PR is a number, the working tree is clean (switching branches
#      must not mix up or lose work) and the PR exists and is open.
#   2. `gh pr checkout <n>`: a local branch tracking the PR's head, fork
#      included.
#   3. `make ci` (the PR may change dependencies) and `make build`.
#   4. Serves dist/ with `astro preview`, as the end-to-end tests do, until
#      you press Enter; then stops the server, switches back to the branch
#      you started on, deletes the PR's branch if step 2 created it (a
#      branch you already had stays: it may hold unpushed work), and runs
#      `make ci`, so your dependencies match your branch again.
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

if ! info="$(gh pr view "$PR" --json state,title --jq '.state + " " + .title' 2>/dev/null)"; then
  cat >&2 <<MSG
REVIEW: PR #$PR NOT FOUND
  Rule: the PR must exist in this repo, and gh must be signed in.
  Fix:  check the number (gh pr list), or sign in: gh auth login
MSG
  exit 1
fi
state="${info%% *}"
title="${info#* }"
if [[ "$state" != "OPEN" ]]; then
  cat >&2 <<MSG
REVIEW: PR #$PR IS $state
  Rule: review checks out an open PR's branch; a merged or closed PR's
        branch is usually deleted.
  Fix:  check the number (gh pr list)
MSG
  exit 1
fi

START="$(git branch --show-current)"
BEFORE="$(git for-each-ref --format='%(refname:short)' refs/heads/)"
PR_BRANCH=""
CREATED=0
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
  if git switch --quiet "$START" && drop_branch && make ci >/dev/null 2>&1; then
    echo "==> Done: on $START, dependencies restored"
  else
    echo "REVIEW: could not restore $START; run: git switch $START$(drop_hint) && make ci" >&2
  fi
}

# Delete the PR's branch only if this review created it.
drop_branch() {
  [[ "$CREATED" == 1 ]] || return 0
  git branch --quiet -D "$PR_BRANCH" && echo "==> Deleted $PR_BRANCH (checked out for this review)"
}

drop_hint() {
  if [[ "$CREATED" == 1 ]]; then echo " && git branch -D $PR_BRANCH"; fi
}

interrupted() {
  trap - EXIT
  stop_server
  cat >&2 <<MSG

REVIEW: INTERRUPTED (Ctrl-C), so $START was not restored.
  Run: git switch $START$(drop_hint) && make ci
  (Next time, press Enter to stop: it restores $START for you.)
MSG
  exit 130
}

echo "==> Checking out PR #$PR: $title"
gh pr checkout "$PR"
PR_BRANCH="$(git branch --show-current)"
grep -qxF "$PR_BRANCH" <<<"$BEFORE" || CREATED=1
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
