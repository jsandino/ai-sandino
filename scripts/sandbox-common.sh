# sandbox-common.sh — settings shared by the scripts that drive Docker
# Sandboxes (sbx): scripts/sandbox.sh (`make sandbox`) and scripts/loop.sh
# (`make loop`, `make test-loop`) and scripts/sandbox-check.sh
# (`make sandbox-check`). Sourced, not run. Rationale:
# docs/decisions/0023-stage-2-loop-design.md and
# docs/decisions/0025-stage-2-spike-results.md.
# shellcheck shell=bash

# Host-side `node` calls must not pick up a debugger or other options from
# the caller's shell (VS Code's auto-attach sets NODE_OPTIONS=--inspect…,
# which prints "Debugger listening" on every call).
unset NODE_OPTIONS

# Never wait on a prompt: some sbx commands ask for confirmation, and with
# their output hidden a script would hang unseen. --no-input turns any
# prompt into an immediate error instead.
sbx() { command sbx --no-input "$@"; }

# The Claude kit, pinned: docker.io/sbx/claude as resolved on 2026-12-17
# (sbx v0.57.0). Change it on purpose, never to :latest or the name
# `claude` (which resolves to :latest), so a new upstream image can't slip
# in unseen. After changing it, rebuild the template: make sandbox.
BASE_KIT="docker.io/sbx/claude@sha256:ce4e85d0c9c6ac972c8779ff80d8cfd4417bc2d4abe8e220ad0c7450d5af1bf1"

# Lighthouse finds Chrome through CHROME_PATH. In a sandbox the browser is
# Playwright's full Chromium, whose path changes with each Playwright
# release, so it is asked for inside the VM rather than fixed here. A
# command for `sh -c` in the clone (after `make ci`); it prints the path.
CHROME_PATH_CMD="node -e \"console.log(require('@playwright/test').chromium.executablePath())\""

# The template every loop sandbox starts from, built by `make sandbox`.
TEMPLATE="ai-sandino-loop:latest"

# Every command inside a sandbox runs as the agent user with only its own
# group: sbx's default user also adds the sudo and docker groups, whatever
# /etc/group says.
AGENT="1000:1000"

# The model every loop iteration and boundary check runs on, the cheapest
# current one (docs/decisions/0025-stage-2-spike-results.md).
MODEL="claude-haiku-5-5"

# Kit hosts a loop sandbox doesn't need, denied per sandbox at creation: no
# self-update mid-run, no remote MCP, no remote control.
DENY_HOSTS=(downloads.claude.ai mcp-proxy.anthropic.com bridge.claudeusercontent.com)

# The bot the loop pushes as, and the repo its PRs target. The bot has no
# write access to UPSTREAM (docs/development.md#bot-account).
BOT="jsandinobot"
UPSTREAM="jsandino/ai-sandino"
