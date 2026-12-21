# 0025 — Adjust the Stage 2 loop to what the spike showed

- **Status:** Accepted; the version stamp superseded by
  [0026](0026-boundary-check-every-run.md)
- **Date:** 2026-12-20
- **Supersedes:** 0023-stage-2-loop-design (the points listed under
  Decision only)

---

## Context

[ADR 0023](0023-stage-2-loop-design.md) set the Stage 2 loop's design and
named checks to run by hand before `make loop` is used: `dontAsk` under
`sbx exec`, gate-file denials in `-p` runs, `git push` and a cross-fork
`gh pr create` with the injected token, the clone surviving a restart, and
Chromium inside the VM. The spike (phase 002, step 14.8) ran them on
2026-12-19 and 2026-12-20, on `sbx` v0.57.0, Claude Code 2.1.352 and the
template `ai-sandino-loop:latest`, in a throwaway sandbox named `spike`.

| # | Check | Result |
|---|---|---|
| 1 | `claude -p --permission-mode dontAsk` runs as `1000:1000` with the project settings; `--dangerously-skip-permissions` is passed anyway | Runs. The skip-all flag is **ignored**: a Bash call outside the allowlist was denied with and without it |
| 2 | With `--allowedTools "Edit,Write"`, write a new file, then edit `lefthook.yml` | The new file is allowed; the gate-file edit is **denied** |
| 3 | Push a branch to `jsandinobot/ai-sandino` over HTTPS; open a cross-fork PR; read the bot's permissions on `jsandino/ai-sandino` | Push and PR work with the token the proxy injects, and nothing in the VM holds it. The bot has `push: false`, `admin: false`. CI waited for approval, then passed |
| 4 | Stop and restart the sandbox | The clone keeps its branch, commits and files. `--output-format json` arrives cleanly on stdout |
| 5 | Write into the host repo's mount from inside the VM | Refused: `/run/sandbox/source` is read-only, and nothing reached the Mac |
| 6 | Create from the pinned kit digest with `-t ai-sandino-loop:latest`; deny three of the kit's hosts for one sandbox | The kit stays pinned (naming `claude` resolves to `latest`). A per-sandbox deny beats the kit's allow |

Chromium inside the VM was already proven by `make sandbox`, which runs
the end-to-end tests and Lighthouse there.

The spike also turned up findings ADR 0023 didn't foresee: costs, GitHub
access from the clone, the `sbx` sign-in, and the PR preview.

## Decision

ADR 0023 stands, with these changes:

- **Model:** loop runs use **Claude Haiku 5.5** (`claude-haiku-5-5`) until
  `loop.sh` takes the model as a per-run setting. Starting an iteration
  cost US$0.14 on the default (Opus 5.5) and US$0.002 on Haiku 5.5, and
  about US$0.0003 when the context is cached.
- **Spend caps:** `--max-budget-usd` is checked after each API call, so an
  iteration can overshoot its cap by up to one call (US$0.14 against a
  US$0.05 cap in the spike). `loop.sh` sets the per-iteration cap with that
  margin in mind, and the Console workspace's monthly limit (US$20) stays
  the hard ceiling.
- **How the driver calls `sbx`:**
  - Every call is `sbx exec -u 1000:1000 … < /dev/null`. `sbx`'s default
    user re-adds the `sudo` and `docker` groups, and without stdin
    `claude -p` waits 3 seconds for input.
  - Sandboxes are created from the **pinned kit digest** with
    `-t ai-sandino-loop:latest`, never from the name `claude`.
  - Each run sandbox denies the kit's hosts the loop doesn't need:
    `downloads.claude.ai` (no self-update mid-run),
    `mcp-proxy.anthropic.com` and `bridge.claudeusercontent.com`.
- **GitHub from the clone:** the clone's `origin` is a copy of the host's
  SSH remote, which the sandbox blocks. The driver fetches and pushes with
  explicit HTTPS URLs only.
- **PRs:** loop PRs are opened as normal PRs, not drafts, since they are
  meant to be merged after review. The driver still opens them, not the
  agent. The reason changes: `/pr` *could* reach a sandbox through `sbx`'s
  shared skills store, but keeping `git push` and `gh` off the agent's
  allowlist is the stronger guarantee.
- **Reviewing a bot PR:** Cloudflare builds no preview for PRs from the
  fork, so Javier reviews the site with **`make review PR=<n>`**, which
  checks the PR out, builds it and serves `dist/` locally.
- **The `sbx` sign-in:**
  - It expires, and `sbx diagnose` still reports "authenticated" when it
    has. The daemon then refuses to mount the workspace
    (`authentication_required`), so sandboxes can't start or restart.
  - A standalone `sbx login` is enough; Docker Desktop is not needed.
  - `loop.sh` checks the sign-in by starting something, not through
    `diagnose`.
- **Boundary self-test:** a new script, `make sandbox-check`, repeats the
  checks above that have no side effects:
  - no route to root;
  - the host repo is read-only inside the VM;
  - the skip-all flag is ignored, and `dontAsk` denies anything not
    allowed;
  - gate-file edits are denied;
  - the narrowed kit hosts are refused;
  - the bot has no write access, read through `gh api`.

  It runs at the end of `make sandbox`, so the template is saved only if it
  passes, and at the start of every `make loop` run, in that run's own
  sandbox. On success it records the `sbx` and Claude Code versions it
  passed against, and `make loop` refuses to start when they differ, so an
  upgrade can't skip it. The push-and-PR path (check 3) has side effects,
  so it stays a manual check, repeated after an `sbx` upgrade.
- **Leftovers:**
  - `sbx` stops idle sandboxes on its own.
  - When a sandbox is removed, `sbx` keeps a copy of its branches under
    `refs/sandboxes/<name>/` in the host repo. `make sandbox` and a
    successful `make loop` delete their own copies. After a failed run they
    stay until Javier has recovered what he needs.

## Alternatives considered

- **Keep Opus 5.5 for the loop:** about 60 times the start-up cost of each
  iteration against a US$20 monthly limit. A later step makes the model a
  per-run choice.
- **Rely on `sbx diagnose` for the sign-in:** it reported "authenticated"
  while the daemon refused to start sandboxes.
- **Build a Cloudflare preview for fork PRs in CI:** fork runs get no
  secrets, so it would need a separate, privileged workflow. Reviewing
  locally needs no new trust.
- **A test suite in CI for the boundary checks:** GitHub's runners can't
  run `sbx` microVMs, and the checks depend on the `sbx` version, the kit
  and Claude Code on Javier's Mac, not on the repo. They run there, when
  the template is built and before each run.

## Consequences

- **Positive:**
  - Every point ADR 0023 left open is now confirmed by a hands-on check.
  - The boundary is re-checked automatically on every rebuild and every
    run, and after any upgrade.
  - Loop runs cost cents, not dollars.
- **Negative:**
  - Javier signs in to `sbx` again when the session expires.
  - Reviewing a bot PR takes a local build.
  - Haiku 5.5 may need more iterations than a larger model for the same
    brief.
- **Neutral:**
  - The push-and-PR path is checked by hand after `sbx` upgrades, not on
    every run.

## References

[ADR 0023](0023-stage-2-loop-design.md),
[ADR 0012](0012-staged-agent-autonomy.md),
[ADR 0022](0022-guard-rails-and-isolation-by-mode.md),
[`research/0023`](../../research/0023-sbx-headless-loop.md),
[`research/0022`](../../research/0022-bot-account-merge-block.md); the
spike's PR: <https://github.com/jsandino/ai-sandino/pull/47> (closed).
