# 0022 — Enforce the agent's Never list with guard rails, and isolate by mode

- **Status:** Accepted
- **Date:** 2026-12-12

---

## Context

`CLAUDE.md` lists what the agent must never do: push to `main`, merge,
force-push, bypass hooks, edit gate files, weaken tests. Until now that list
was prose the agent is asked to follow. `.claude/settings.json` denied only
`npm`-style commands and two destructive git commands.

Research ([`0020`](../../research/0020-claude-code-permission-rules.md)),
a canary test and a dry run of every check target on Claude Code 2.1.86
showed what each layer can enforce:

- **Permission rules** run in the client before a tool call. A deny beats
  every allow, in every mode, but Bash rules match text: `git -C . push`
  slips past `Bash(git push *)`, and a script can write any file an `Edit`
  rule protects. The docs call them "not a security boundary".
- **The sandbox** (macOS Seatbelt, configured in `settings.json`) wraps every
  Bash command and its children. It blocked reads and writes on denied
  paths (scripts included), blocked domains off the network allowlist, and
  refused to retry outside the sandbox. But it leaves the macOS keychain
  reachable, and Chromium can't start inside it, so `make test-e2e` and
  `make lighthouse` fail. `/pr` would fail too: `git push` needs `~/.ssh`
  and `gh` needs the keychain. Each of these would have to run outside the
  sandbox, behind a prompt.
- **GitHub's `protect-main` ruleset** already requires a PR, blocks
  force-pushes and deletion, and has no bypass actors. It requires no
  approvals, and the agent uses Javier's identity, so nothing server-side
  stops an agent merging.

A Docker Sandbox ([`0021`](../../research/0021-docker-sandboxes.md)) closes
the keychain and identity gaps (a microVM, credentials injected by a host
proxy), but it is terminal-only and young.

## Decision

Isolate **by mode**.

In **gated sessions** Javier approves each step and reviews every diff, so
he is the boundary. The agent runs on the host with no sandbox, and
`.claude/settings.json` adds guard rails that hold in every permission
mode, auto mode included:

- **deny** the Never list's command forms: pushing to `main`,
  force-pushing, `gh pr merge` and merges through `gh api`, `--no-verify`
  and `git commit -n`, and `--dangerously-skip-permissions`; bypass mode is
  disabled;
- **ask** before any `Edit` of a gate file (`.github/`, `.claude/`,
  `lefthook.yml`, `lighthouserc.json`, `tools/`, `vitest.config.ts`,
  `playwright.config.ts`), so the agent can still make an approved change.

`CLAUDE.md` keeps the Never list as the statement of intent and points to
these settings as its enforcement.

**Autonomous runs** (the Stage 2 loop, [ADR 0012](0012-staged-agent-autonomy.md))
must not rely on these guard rails alone: no human is watching. They run in
a Docker Sandbox as a separate GitHub bot account that can open PRs but not
merge them, designed with the loop itself (phase 002, step 14). That step
also settles how the loop's settings coexist with this file:
the Docker Sandbox starts Claude in bypass mode, which this file disables,
and `ask` rules may not hold there.

## Alternatives considered

- **The Seatbelt sandbox in gated sessions:** the dry run showed the
  browser checks and `/pr` would all need to run outside it behind a
  prompt, and the keychain stays reachable anyway. Too much friction for
  little gain while a human approves each step.
- **Deny gate-file edits outright:** every approved change to a gate file
  would then fall to Javier by hand; `ask` keeps the approval and the
  workflow.
- **Move Javier's `gh` token out of the keychain:** it protects only that
  token, and puts it in a plain file.
- **A Docker Sandbox for every session:** the strongest isolation, but no
  VS Code integration, and gated work already has a human approving each
  step.
- **A PreToolUse hook for argument-level checks:** more precise than Bash
  patterns, but it still matches text, and CI re-runs every check, so a
  skipped hook gains nothing. Deferred until a real miss shows it's needed.

## Consequences

- **Positive:** the Never list's commands are refused by settings, not just
  stated, in every permission mode; gate-file edits always stop for
  Javier's approval; the everyday workflow (`make`, browsers, `/pr`) is
  unchanged.
- **Negative:** the rules match text, so a command they don't catch (a
  script, `git -C`) is still possible, and only review stops it. They
  depend on the Claude Code version, so they are re-checked after each
  upgrade.
- **Neutral:** gated sessions can read Javier's credentials, as before;
  that is accepted while a human approves each step, and closed for
  autonomous runs by the Docker Sandbox.

## References

[`research/0020`](../../research/0020-claude-code-permission-rules.md),
[`research/0021`](../../research/0021-docker-sandboxes.md),
[ADR 0012](0012-staged-agent-autonomy.md); Claude Code docs:
<https://code.claude.com/docs/en/permissions>,
<https://code.claude.com/docs/en/sandboxing>.
