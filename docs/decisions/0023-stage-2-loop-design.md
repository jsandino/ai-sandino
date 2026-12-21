# 0023 — Run the Stage 2 loop in a Docker Sandbox, as a bot that works from a fork

- **Status:** Accepted; the points the spike changed superseded by
  [0025](0025-stage-2-spike-results.md)
- **Date:** 2026-12-16
- **Supersedes:** 0012-staged-agent-autonomy (Stage 2's worktree and `/pr`
  only)

---

## Context

Stage 2 of [ADR 0012](0012-staged-agent-autonomy.md) is a headless loop
(`make loop BRIEF=…`): a fresh context per iteration, one plan item per
iteration, a tool allowlist, and caps on iterations and spend. No human
watches each step, so [ADR 0022](0022-guard-rails-and-isolation-by-mode.md)
ruled that it must not rely on the text-matching guard rails in
`.claude/settings.json`. It runs in a Docker Sandbox, as a bot account that
can open PRs but not merge them. ADR 0022 left open how the loop's settings
coexist with that file, which disables bypass mode.

The research showed two constraints. On a personal repo every collaborator
has write access, and write access includes merging any approved PR. A
required approval therefore doesn't stop a collaborator bot merging once
Javier approves its PR ([`research/0022`](../../research/0022-bot-account-merge-block.md)).
Docker Sandboxes (`sbx`) does support a documented headless flow,
`sbx create --clone` followed by `sbx exec … claude -p`. It keeps secrets
on the host and denies outbound traffic by default. But it doesn't work
from a git worktree, it doesn't import user-level `~/.claude` (where `/pr`
lives), and some of its behaviour is still unconfirmed
([`research/0023`](../../research/0023-sbx-headless-loop.md)).

## Decision

**Identity: a bot that works from its own fork.** A dedicated GitHub bot
account forks the repo, pushes run branches to that fork and opens PRs
against `main`. It is not a collaborator on the repo or on any other repo,
so it has nothing to merge with. Its token is a classic PAT with only
`public_repo`. `protect-main` stays as it is, so Javier merges his own PRs
as before. Actions is set to **Require approval for all external
contributors**, so no bot PR runs CI until Javier approves it.

**Runtime: `sbx` in clone mode, one sandbox per run.** Each run creates a
named sandbox with `--clone` from the main checkout. The host repo is
read-only inside it, and the agent's edits stay in a private clone until
they are pushed. This replaces the separate worktree in ADR 0012, which
`sbx` can't use. Both the `sbx` version and the sandbox image are pinned.
Telemetry is off, and ssh-agent forwarding is off, so the bot pushes over
HTTPS. The network uses the Locked Down preset plus an allowlist (GitHub,
the Anthropic API, the npm registry and Playwright's browser hosts), kept
in `development.md`.

**Permissions: `dontAsk` with an explicit allowlist, never bypass.**
`loop.sh` runs each iteration as
`sbx exec <run> -- claude -p … --permission-mode dontAsk --allowedTools …`.
It never relies on `sbx run`, which starts Claude in bypass mode.
`.claude/settings.json` stays unchanged and applies inside the sandbox. Its
deny rules hold, and under `dontAsk` its `ask` rules on gate files become
denials. The iteration allowlist covers editing files, `make` targets and
`git` commits on the run branch. It excludes `git push`, `gh` and network
tools.

**PRs: the driver opens them, not the agent.** When a run ends with every
plan item done and every check passing, `loop.sh` pushes the run branch to
the fork and runs `gh pr create` with `sbx exec`. The agent never holds a
push or PR tool, and `/pr`, which isn't available inside the sandbox, isn't
needed. For Stage 2 this replaces ADR 0012's "pre-approved: … `/pr`". Stage
1 runs still end with `/pr`.

**Auth: a dedicated Anthropic API key**, stored with `sbx secret set
anthropic`, separate from Javier's subscription. The bot PAT is stored with
`sbx secret set github`. Neither enters the VM: the host proxy adds them to
outgoing requests.

**Caps and run state.**
- **Caps:** an iteration cap, `--max-budget-usd` per iteration, and a total
  budget that `loop.sh` sums from each iteration's `total_cost_usd`. The
  run stops when any cap is hit.
- **Plan:** `checklist.md` lives in the clone and persists for the life of
  the run's sandbox. It is gitignored.
- **Log:** the run log is written on the host from each iteration's JSON
  output.

**To confirm before the first run.** The spike (phase 002, step 14.8)
checks five things. If any fails, this ADR is amended or superseded before
`make loop` is used.

1. `dontAsk` works under `sbx exec` with the project settings.
2. The gate-file `ask` rules deny in `-p` runs.
3. `git push` over HTTPS and a cross-fork `gh pr create` work with the
   injected token.
4. The clone survives a stop and restart, and the JSON output arrives
   cleanly on stdout.
5. Chromium runs inside the sandbox with the project's Playwright and
   Lighthouse versions.

## Alternatives considered

- **The bot as a collaborator, with 1 required approval and Javier as the
  bypass actor:** once Javier approves a bot PR, the bot can merge it
  itself, because approval is all the rule checks. Not a server-side block.
- **A fine-grained PAT:** it can't act on a repo owned by another user.
- **The agent opens the PR with `/pr`:** `/pr` lives in Javier's user-level
  `~/.claude`, which `sbx` doesn't import. Copying it into the project
  would mean editing `.claude/`, a gate file. It would also give the agent
  push and `gh` rights that the driver can hold instead.
- **`sbx run` in bypass mode, as the docs show:** it gives up the deny and
  ask rules, and the project settings disable bypass mode anyway.
  Undocumented behaviour is not a boundary to rely on.
- **Podman or Colima:**
  - **What they offer:** both are mature and would run the same loop in a
    container with the repo mounted read-only.
  - **Credentials:** they would pass the credentials in, where the agent
    can read them. That matters less for a `public_repo` token on a bot
    that has no rights upstream, and more for the Anthropic API key, which
    could be read and spent.
  - **Network:** neither filters outbound traffic.
  - **Role:** they are the fallback if the spike shows `sbx` can't do the
    job (see the corrected comparison in
    [`research/0023`](../../research/0023-sbx-headless-loop.md)).
- **Javier's subscription instead of an API key:** unattended sign-in
  inside `sbx` isn't documented, and a separate key gives Stage 2 its own
  spend limit.

## Consequences

- **Positive:**
  - The bot can't merge, push to `main` or change settings, whatever the
    agent runs.
  - Javier's credentials never enter the sandbox.
  - Gate-file edits are refused, not just discouraged.
  - Opening the PR is a fixed step in a script, not an agent decision.
- **Negative:**
  - Every bot PR needs one click to start CI.
  - `sbx` is proprietary, young and released about weekly, so its pinned
    version has to be checked again before each upgrade.
  - The toolchain (Node and Chromium; no pandoc or LaTeX, because agents
    don't edit guide source, so a loop never rebuilds a PDF) has to be
    maintained as a sandbox image.
  - The bot account, its token and the API key are three more things to
    rotate.
- **Neutral:**
  - Stage 1 runs and gated sessions are unchanged.
  - The fork carries only run branches; its `main` is never synced.

## References

[`research/0022`](../../research/0022-bot-account-merge-block.md),
[`research/0023`](../../research/0023-sbx-headless-loop.md),
[`research/0021`](../../research/0021-docker-sandboxes.md),
[`research/0005`](../../research/0005-ralph-loop.md),
[ADR 0012](0012-staged-agent-autonomy.md),
[ADR 0022](0022-guard-rails-and-isolation-by-mode.md).
