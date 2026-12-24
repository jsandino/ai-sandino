#!/usr/bin/env bash
#
# loop.sh — run the Stage 2 loop on one Ready brief. Called by:
#
#   make loop BRIEF=<name>.md        a real run: a brief in docs/briefs/,
#                                    from a clean main; pushes and opens a PR
#   make test-loop [BRIEF=<path>]    loop.sh --test: tests the loop itself;
#                                    any brief path (default the smoke test,
#                                    tests/loop/smoke.md), from the current branch
#                                    (still clean); never pushes or opens a PR
#
# Caps, as make variables: MAX_ITER (default 20), ITER_USD (per-iteration
# cap, default 0.50), MAX_USD (whole run, default 5).
#
# Rationale: docs/decisions/0023-stage-2-loop-design.md and
# docs/decisions/0025-stage-2-spike-results.md. Run state:
# docs/development.md#loop-run-state.
#
# This script runs on the host and only issues sbx, git and gh commands; the
# agent works inside a microVM, on a clone of this repo:
#
#   1. Pre-flight: Ready brief; clean tree; on main, level with origin/main
#      (not with --test); the template exists.
#   2. Setup: a sandbox from the pinned kit and the template (clone mode),
#      the kit's unneeded hosts denied; the fork's merged loop branches
#      deleted (not with --test); run branch, git identity, make ci,
#      the starting test count, the brief and checklist copied in.
#   3. Iterations: one fresh `claude -p` per checklist item, under dontAsk
#      with a fixed allowlist, until every item is done, one is blocked,
#      one fails three times, or a cap is hit. Each is logged on the host.
#   4. Finish: on success, every check and no fewer tests than at the
#      start, then push to the bot's fork and open a PR, and remove the
#      sandbox. Otherwise keep it for inspection.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# The sbx() wrapper, BASE_KIT, TEMPLATE, AGENT, MODEL, DENY_HOSTS, BOT and
# UPSTREAM, shared with scripts/sandbox.sh and scripts/sandbox-check.sh.
# shellcheck source=scripts/sandbox-common.sh
source "$ROOT_DIR/scripts/sandbox-common.sh"

# --- Settings ----------------------------------------------------------------

# The iteration's tools. No push, no gh, no network tools: the driver pushes.
# Rules match text, so this is one layer; the VM and the settings are the
# boundary (docs/decisions/0022-guard-rails-and-isolation-by-mode.md).
# Exact make targets only: `make *` would also allow `make test-loop` (a loop
# inside the loop), `make merged`, `make install` and `make sandbox`. Keep
# this list and CLAUDE.md's "Loop iteration (Stage 2)" in step.
MAKE_TARGETS=(format format-check lint lint-fix typecheck test-unit build linkcheck test-e2e lighthouse pdf-check)
ALLOWED_TOOLS="Read,Edit,Write,Glob,Grep"
for t in "${MAKE_TARGETS[@]}"; do ALLOWED_TOOLS+=",Bash(make $t)"; done
# `git mv` lets a brief move files (history kept). There is no `git rm` or
# `rm`; `git mv -f` could overwrite a file, which review of the PR catches.
ALLOWED_TOOLS+=",Bash(git add *),Bash(git mv *),Bash(git commit *),Bash(git status*),Bash(git diff*),Bash(git log*)"
MAX_ATTEMPTS=3
# Run folders in .loop/runs/ kept on the Mac; older ones are deleted at the
# start of each run, so transcripts don't pile up.
KEEP_RUNS=10

TEST=0
if [[ "${1:-}" == "--test" ]]; then TEST=1; shift; fi
MAX_ITER="${MAX_ITER:-20}"
ITER_USD="${ITER_USD:-0.50}"
MAX_USD="${MAX_USD:-5}"

STATE="node $ROOT_DIR/scripts/loop-state.mjs"

stop() {
  echo >&2
  echo "LOOP: $1" >&2
  shift
  for line in "$@"; do echo "  $line" >&2; done
  exit 1
}

# --- 1. Pre-flight -------------------------------------------------------------

BRIEF_ARG="${1:-}"
[[ -n "$BRIEF_ARG" ]] || stop "NO BRIEF" \
  "Rule: a loop run implements one Ready brief." \
  "Fix:  make loop BRIEF=<name>.md"
if [[ -f "$BRIEF_ARG" ]]; then BRIEF="$BRIEF_ARG"; else BRIEF="docs/briefs/$BRIEF_ARG"; fi
[[ -f "$BRIEF" ]] || stop "BRIEF NOT FOUND: $BRIEF" \
  "Fix:  name a file in docs/briefs/, or give a path."
$STATE ready "$BRIEF" || stop "BRIEF NOT READY: $BRIEF" \
  "Rule: only a Ready brief may start a run (docs/README.md#documentation-conventions)." \
  "Fix:  settle what keeps it in Draft, then set its Status to Ready."
unchecked="$($STATE unchecked "$BRIEF")" || stop "CRITERIA WITH NO CHECK THE AGENT CAN RUN: $unchecked" \
  "Rule: every acceptance criterion ends with '→ check: …'; what only a person" \
  "      can judge goes in the brief's '## Human review' section (docs/README.md)." \
  "Fix:  add a check to each criterion listed, or move it to Human review."

command -v sbx >/dev/null || stop "sbx NOT FOUND" \
  "Fix:  install it as described in docs/prerequisites.md (Stage 2 loop only)."

[[ -z "$(git status --porcelain)" ]] || stop "UNCOMMITTED CHANGES" \
  "Rule: the sandbox clones committed state only; the tree must be clean." \
  "Fix:  commit or set aside your changes, then re-run."
if [[ "$TEST" == 0 ]]; then
  [[ "$(git branch --show-current)" == "main" ]] || stop "NOT ON main" \
    "Rule: a run starts from main, so the PR holds only the run's commits." \
    "Fix:  git switch main, then re-run. (To test changes to the loop itself" \
    "      on a branch: make test-loop BRIEF=<path>.)"
  git fetch --quiet origin main
  [[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] || stop "main IS NOT LEVEL WITH origin/main" \
    "Rule: a run starts from exactly what is on GitHub's main." \
    "Fix:  git pull --ff-only (or push your commits through a PR first)."
fi

grep -q "${TEMPLATE%%:*}" <<<"$(sbx template ls 2>/dev/null || true)" || stop "TEMPLATE $TEMPLATE NOT FOUND" \
  "Fix:  make sandbox"

SLUG="$(basename "$BRIEF" .md)"
RUN="$SLUG-$(date +%Y%m%d-%H%M)"
SANDBOX="loop-$RUN"
BRANCH="loop/$RUN"
BASE="$(git rev-parse --short HEAD)"
FROM="$(git branch --show-current)"
RUN_DIR="$ROOT_DIR/.loop/runs/$RUN"
LOG="$RUN_DIR/log.jsonl"
mkdir -p "$RUN_DIR"
# Keep the newest KEEP_RUNS run folders, this one included.
ls -1dt "$ROOT_DIR/.loop/runs"/*/ | tail -n +$((KEEP_RUNS + 1)) | while read -r old; do rm -rf "$old"; done

if [[ "$TEST" == 1 ]]; then
  echo "==> TEST run $RUN of the loop itself: brief $BRIEF, from $FROM; no push, no PR"
else
  echo "==> Run $RUN: brief $BRIEF, model $MODEL"
fi
echo "    caps: $MAX_ITER iterations, US\$$ITER_USD each, US\$$MAX_USD in total"

# --- 2. Setup --------------------------------------------------------------------

deny_args=()
for h in "${DENY_HOSTS[@]}"; do deny_args+=(--deny-network "$h"); done

echo "==> Creating $SANDBOX (clone mode, pinned kit, $TEMPLATE)"
sbx create --no-progress --clone --name "$SANDBOX" "${deny_args[@]}" \
  -t "$TEMPLATE" "$BASE_KIT" . || stop "COULD NOT CREATE $SANDBOX"

# The first exec starts the sandbox. When the sbx sign-in has expired, this
# is where it shows (`sbx diagnose` doesn't notice).
WORKDIR="$(sbx exec --no-progress -u "$AGENT" "$SANDBOX" git rev-parse --show-toplevel </dev/null 2>"$RUN_DIR/start.err")" || {
  cat "$RUN_DIR/start.err" >&2
  stop "COULD NOT START $SANDBOX" \
    "If the error says 'mount policy denied', the sbx sign-in has expired." \
    "Fix:  sbx logout && sbx login, then: sbx rm --force $SANDBOX; make $([[ $TEST == 1 ]] && echo test-loop || echo loop) BRIEF=$BRIEF_ARG"
}
echo "    clone (inside the VM, separate from your Mac's copy): $WORKDIR"

vm() { sbx exec --no-progress -u "$AGENT" -w "$WORKDIR" "$SANDBOX" sh -c "$1" </dev/null; }
# Writes stdin to a file in the clone, owned by the agent user (`sbx cp`
# keeps the host's owner, which the agent couldn't edit).
vm_write() { sbx exec --no-progress -i -u "$AGENT" -w "$WORKDIR" "$SANDBOX" sh -c "mkdir -p \"\$(dirname '$1')\" && cat > '$1'"; }

kept() {
  echo >&2
  echo "  The sandbox $SANDBOX is kept, stopped, for inspection:" >&2
  echo "    sbx exec -it -u $AGENT -w $WORKDIR $SANDBOX bash" >&2
  echo "    git fetch sandbox-$SANDBOX    (copies its commits to your Mac)" >&2
  echo "  Remove it with: sbx rm --force $SANDBOX" >&2
  echo "  Run log and final checklist: $RUN_DIR" >&2
}

finish_state() {
  sbx cp "$SANDBOX:$WORKDIR/.loop/checklist.md" "$RUN_DIR/checklist.md" >/dev/null 2>&1 || true
  node -e '
    const fs = require("fs");
    const lines = fs.existsSync(process.argv[1]) ? fs.readFileSync(process.argv[1], "utf8").trim().split("\n").filter(Boolean).map(JSON.parse) : [];
    const cost = lines.reduce((s, l) => s + l.total_cost_usd, 0);
    fs.writeFileSync(process.argv[2], JSON.stringify({ run: process.argv[3], outcome: process.argv[4], iterations: lines.length, total_cost_usd: Number(cost.toFixed(6)) }, null, 2) + "\n");
  ' "$LOG" "$RUN_DIR/summary.json" "$RUN" "$1"
}

halt() {
  local title="$1"; shift
  finish_state "stopped: $title"
  sbx stop "$SANDBOX" >/dev/null 2>&1 || true
  kept
  stop "$title" "$@"
}

# The text of checklist item <n>, shortened, for halt messages: an item is a
# brief criterion, not an iteration.
item_text() { $STATE items "$RUN_DIR/checklist.current.md" | sed -n "${1}p" | cut -c1-160; }

# Stops the run if any gate path changed, by any tool: every path that
# differs from the run's base (renames split into old and new), plus
# untracked files under the gate paths, ignored ones included
# (docs/decisions/0028-gate-path-check-every-iteration.md).
GATE_SPECS="$($STATE gate-paths | tr '\n' ' ')"
check_gates() {
  local changed hits
  changed="$(vm "git -c core.quotePath=false diff --name-only --no-renames $BASE && git -c core.quotePath=false ls-files --others -- $GATE_SPECS")" \
    || halt "COULD NOT LIST THE CHANGED PATHS ($1)"
  hits="$($STATE gate <<<"$changed")" || halt "A GATE PATH CHANGED ($1)" \
    "Rule: a loop run never changes a gate file (CLAUDE.md; ADR 0028)." \
    "Changed: ${hits//$'\n'/, }"
}

# Before any iteration, this run's own sandbox must pass every boundary
# check (docs/decisions/0026-boundary-check-every-run.md).
bash "$ROOT_DIR/scripts/sandbox-check.sh" --in "$SANDBOX" "$WORKDIR" \
  || halt "THE BOUNDARY CHECKS FAILED" "No iteration ran. See the FAIL lines above."

# GitHub deletes a merged PR's branch only in the repo the PR merged into,
# so the fork keeps every run's branch. Delete, as the bot, the `loop/*`
# branches whose PRs have merged; closed ones stay for inspection. Tidying
# isn't worth stopping a run over, so a failure only warns.
if [[ "$TEST" == 0 ]]; then
  echo "==> Deleting the fork's merged loop branches"
  FORK="https://github.com/$BOT/ai-sandino.git"
  merged="$(vm "gh pr list --repo $UPSTREAM --author $BOT --state merged --limit 100 --json headRefName --jq '.[].headRefName'")" \
    || { echo "    (could not list the bot's merged PRs)" >&2; merged=""; }
  while read -r b; do
    [[ "$b" == loop/* ]] || continue
    vm "git ls-remote --exit-code --heads '$FORK' '$b' >/dev/null" || continue
    if vm "git push --quiet '$FORK' --delete '$b'"; then
      echo "    deleted $b"
    else
      echo "    (could not delete $b)" >&2
    fi
  done <<<"$merged"
fi

echo "==> Preparing the clone: branch $BRANCH, bot identity, make ci"
vm "git switch --quiet -c '$BRANCH' && git config user.name '$BOT' && git config user.email '$BOT@users.noreply.github.com'" \
  || halt "COULD NOT CREATE THE RUN BRANCH"
vm "make ci >/dev/null" || halt "make ci FAILED IN THE SANDBOX"
# A run must not end with fewer tests than it started with (docs/README.md,
# briefs): briefs never state a count, which goes stale as tests are added.
TESTS_START="$(vm "make test-count")" || halt "COULD NOT COUNT THE TESTS AT THE START"
# Every iteration and the final checks get CHROME_PATH, so the agent's
# `make lighthouse` finds the sandbox's Chromium, as the driver's does.
CHROME_PATH_VM="$(vm "$CHROME_PATH_CMD")" && [[ -n "$CHROME_PATH_VM" ]] \
  || halt "COULD NOT FIND PLAYWRIGHT'S CHROMIUM IN THE SANDBOX" \
    "Fix:  rebuild the template (make sandbox), which installs it."

vm_write .loop/brief.md <"$BRIEF" || halt "COULD NOT COPY THE BRIEF"
$STATE build "$BRIEF" "$RUN" "$BRANCH" "$BASE" "$FROM" | vm_write .loop/checklist.md \
  || halt "COULD NOT WRITE THE CHECKLIST"
$STATE build "$BRIEF" "$RUN" "$BRANCH" "$BASE" "$FROM" >"$RUN_DIR/checklist.initial.md"
ITEMS="$($STATE items "$RUN_DIR/checklist.initial.md")"
[[ -n "$ITEMS" ]] || halt "THE BRIEF HAS NO ACCEPTANCE CRITERIA" \
  "Rule: the checklist is copied from the brief's '## Acceptance criteria' list."

PROMPT="$(sed -e 's|{{BRIEF}}|.loop/brief.md|' -e 's|{{CHECKLIST}}|.loop/checklist.md|' scripts/loop-prompt.md)"

# --- 3. Iterations -------------------------------------------------------------------

spent=0
last_item=""
same_item=0
for ((i = 1; i <= MAX_ITER; i++)); do
  vm "cat .loop/checklist.md" >"$RUN_DIR/checklist.current.md" || halt "COULD NOT READ THE CHECKLIST"

  # Items are copied from the brief; iterations may not add, remove or
  # reword them.
  [[ "$($STATE items "$RUN_DIR/checklist.current.md")" == "$ITEMS" ]] || halt "THE CHECKLIST'S ITEMS WERE CHANGED" \
    "Rule: iterations change only an item's box, status, attempts and notes."

  decision="$($STATE next "$RUN_DIR/checklist.current.md")"
  case "$decision" in
    done) break ;;
    blocked*) halt "CHECKLIST ITEM ${decision#blocked } IS BLOCKED" \
      "Item: $(item_text "${decision#blocked }")" \
      "Its notes in $RUN_DIR/checklist.md say what the brief doesn't supply." ;;
  esac
  item="${decision#next }"
  if [[ "$item" == "$last_item" ]]; then same_item=$((same_item + 1)); else same_item=1; last_item="$item"; fi
  ((same_item <= MAX_ATTEMPTS)) || halt "CHECKLIST ITEM $item FAILED $MAX_ATTEMPTS TIMES" \
    "Item: $(item_text "$item")" \
    "Rule: three failed attempts at the same item stop the run (CLAUDE.md)." \
    "Its notes in $RUN_DIR/checklist.md say what the agent tried."

  awk -v s="$spent" -v m="$MAX_USD" 'BEGIN { exit !(s >= m) }' && halt "SPEND CAP REACHED (US\$$spent of US\$$MAX_USD)"

  echo "==> Iteration $i: item $item (attempt $same_item), spent so far US\$$spent"
  # The session streams to a transcript on the Mac, one JSON event per line:
  # watch it with `tail -f` (research/0025-claude-stream-json.md).
  transcript="$RUN_DIR/iteration-$i.jsonl"
  echo "    transcript: ${transcript#"$ROOT_DIR"/}"
  sbx exec --no-progress -u "$AGENT" -w "$WORKDIR" "$SANDBOX" \
    env CHROME_PATH="$CHROME_PATH_VM" claude -p "$PROMPT" --model "$MODEL" --permission-mode dontAsk \
    --allowedTools "$ALLOWED_TOOLS" --output-format stream-json --verbose --max-budget-usd "$ITER_USD" \
    </dev/null >"$transcript" 2>"$RUN_DIR/iteration-$i.err" || true
  commit="$(vm "git rev-parse --short HEAD" || true)"
  line="$($STATE logline "$i" "$item" "$commit" <"$transcript")"
  echo "$line" >>"$LOG"
  spent="$(node -e 'console.log((Number(process.argv[1]) + JSON.parse(process.argv[2]).total_cost_usd).toFixed(6))' "$spent" "$line")"
  node -e 'const l = JSON.parse(process.argv[1]); console.log(`    ${l.subtype}, ${l.num_turns} turns, US$${l.total_cost_usd}, ${l.permission_denials} denials, HEAD ${l.commit}`)' "$line"
  check_gates "after iteration $i"
done

# The last iteration may have finished the last item: decide from the
# checklist as it is now, not from the state before that iteration.
vm "cat .loop/checklist.md" >"$RUN_DIR/checklist.current.md" || halt "COULD NOT READ THE CHECKLIST"
[[ "$($STATE items "$RUN_DIR/checklist.current.md")" == "$ITEMS" ]] || halt "THE CHECKLIST'S ITEMS WERE CHANGED" \
  "Rule: iterations change only an item's box, status, attempts and notes."
decision="$($STATE next "$RUN_DIR/checklist.current.md")"
case "$decision" in
  done) ;;
  blocked*) halt "CHECKLIST ITEM ${decision#blocked } IS BLOCKED" \
    "Item: $(item_text "${decision#blocked }")" \
    "Its notes in $RUN_DIR/checklist.md say what the brief doesn't supply." ;;
  *) halt "ITERATION CAP REACHED ($MAX_ITER)" ;;
esac

# --- 4. Finish ---------------------------------------------------------------------------

echo "==> Every item is done. Running every check in the sandbox"
vm "export CHROME_PATH='$CHROME_PATH_VM'
  make format-check && make lint && make typecheck && make test-unit && make build && make linkcheck && make test-e2e && make lighthouse && make pdf-check" \
  || halt "THE FINAL CHECKS FAILED"
TESTS_END="$(vm "make test-count")" || halt "COULD NOT COUNT THE TESTS AT THE END"
((TESTS_END >= TESTS_START)) || halt "THE RUN LOST TESTS ($TESTS_START → $TESTS_END)" \
  "Rule: a run never deletes or weakens a test (CLAUDE.md)." \
  "Fix:  find the removed tests with git diff $BASE -- tests/"
check_gates "before the push"

finish_state "done"

if [[ "$TEST" == 1 ]]; then
  sbx stop "$SANDBOX" >/dev/null 2>&1 || true
  echo "==> Done (test run): every item done and every check passed; nothing pushed."
  kept
  exit 0
fi

echo "==> Pushing $BRANCH to $BOT/ai-sandino and opening the PR"
vm "git push --quiet https://github.com/$BOT/ai-sandino.git '$BRANCH'" || halt "PUSH FAILED"
# The body goes in a file inside the VM, so it needs no shell quoting.
{
  printf 'loop run %s\n\n' "$RUN"
  printf 'Brief `%s`, model `%s`.\n\n' "$BRIEF" "$MODEL"
  printf '```json\n%s\n```\n\n' "$(cat "$RUN_DIR/summary.json")"
  printf 'Review locally with `make review PR={{PR}}`. The brief'"'"'s Human review section, if it has one, lists what still needs a person.\n'
} | vm_write .loop/pr-body.md || halt "COULD NOT WRITE THE PR BODY"
url="$(vm "gh pr create --repo $UPSTREAM --head '$BOT:$BRANCH' --base main --title 'feat: implement the $SLUG brief' --body-file .loop/pr-body.md")" \
  || halt "COULD NOT OPEN THE PR" "The branch is pushed to $BOT/ai-sandino."
# The PR number exists only now: put it into the review hint. The PR is
# already open, so a failed edit only warns. Not `gh pr edit`: it also reads
# the PR's reviewers and teams, which needs `read:org`, and the bot's token
# is `public_repo` only (docs/development.md#bot-account). The REST call
# sets just the body, which the PR's author may do.
pr="${url##*/}"
vm "sed -i 's/{{PR}}/$pr/' .loop/pr-body.md && gh api -X PATCH 'repos/$UPSTREAM/pulls/$pr' -F body=@.loop/pr-body.md >/dev/null" \
  || echo "    (could not put the PR number into its review hint)" >&2

sbx rm --force "$SANDBOX" >/dev/null 2>&1 || true
git for-each-ref --format='%(refname)' "refs/sandboxes/$SANDBOX" | while read -r ref; do git update-ref -d "$ref"; done
echo "==> Done: $url"
echo "    Review: make review PR=$pr"
echo "    Run log: $RUN_DIR"
