# 0022 — Enforce the agent's Never list with guard rails, and isolate by mode

- **Status:** Proposed
- **Date:** 2026-12-08

---

## Context

`CLAUDE.md` lists what the agent must never do: push to `main`, merge,
force-push, bypass hooks, edit gate files, weaken tests. Until now that list
was prose the agent is asked to follow. `.claude/settings.json` denies only
`npm`-style commands and two destructive git commands.

Research ([`0020`](../../research/0020-claude-code-permission-rules.md))
and a canary test on Claude Code 2.1.86 showed what each layer can enforce:

- **Permission deny rules** run in the client before a tool call. They beat
  every allow, in every mode, but Bash rules match text: `git -C . push`
  slips past `Bash(git push *)`, and a script can write any file an `Edit`
  rule protects. The docs call them "not a security boundary".
- **The sandbox** (macOS Seatbelt, configured in `settings.json`) wraps every
  Bash command and its children. In the test it blocked reads and writes on
  denied paths (scripts included), blocked domains off the network
  allowlist, and refused to retry outside the sandbox. It did **not** block
  the macOS keychain: its profile always allows the keychain service, so a
  sandboxed command can read items written by command-line tools, such as
  the `gh` token.
- **GitHub's `protect-main` ruleset** already requires a PR, blocks
  force-pushes and deletion, and has no bypass actors. It requires no
  approvals, and the agent uses Javier's identity, so GitHub can't tell the
  agent from him: nothing server-side stops an agent merging.

A Docker Sandbox ([`0021`](../../research/0021-docker-sandboxes.md)) closes
the keychain and identity gaps (a microVM, credentials injected by a host
proxy), but it is terminal-only and young.

## Decision

Isolate **by mode**. In **gated sessions** Javier approves each step, so he
is the boundary; the agent runs on the host, and two layers in
`.claude/settings.json` catch mistakes early:

1. **Deny rules** for the Never list: Bash rules for pushing, merging and
   `--no-verify`; `Edit` rules for every gate file; bypass mode disabled.
2. **The Seatbelt sandbox**, on for every Bash command, with no retry
   outside it: no writes to gate files, no reads of `~/.ssh` or
   `~/.config/gh`.

`CLAUDE.md` keeps the Never list as the statement of intent and points to
these settings as its enforcement, instead of restating the rules.

**Autonomous runs** (the Stage 2 loop, [ADR 0012](0012-staged-agent-autonomy.md))
must not rely on these guard rails alone: no human is watching, and the
keychain stays reachable. They run in a Docker Sandbox as a separate GitHub
bot account that can open PRs but not merge them. That is designed and
recorded with the loop itself (phase 002, step 14).

## Alternatives considered

- **Deny rules only:** the docs and the research list easy bypasses; the
  sandbox is what stops a script writing a gate file.
- **Move Javier's `gh` token out of the keychain:** it protects only that
  token, other command-line tools' keychain items stay readable, and it
  puts the token in a plain file.
- **A Docker Sandbox for every session:** the strongest isolation, but no
  VS Code integration, and gated work already has a human approving each
  step.
- **A PreToolUse hook for argument-level checks:** more precise than Bash
  patterns, but it still matches text, and CI re-runs every check, so a
  skipped hook gains nothing. Deferred until a real miss shows it's needed.

## Consequences

- **Positive:** the Never list is enforced by settings, not just stated;
  scripts can no longer write gate files or read SSH and `gh` credentials
  from a gated session.
- **Negative:** gated sessions can't edit gate files; when a step must
  (like this one), Javier makes the edit or temporarily lifts the rule.
  Every new network domain a command needs must be approved or allowlisted.
  The rules depend on the Claude Code version, so they are re-checked after
  each upgrade.
- **Neutral:** gated sessions can still read keychain items written by
  command-line tools; that is accepted while a human approves each step,
  and closed for autonomous runs by the Docker Sandbox.

## References

[`research/0020`](../../research/0020-claude-code-permission-rules.md),
[`research/0021`](../../research/0021-docker-sandboxes.md),
[ADR 0012](0012-staged-agent-autonomy.md); Claude Code docs:
<https://code.claude.com/docs/en/permissions>,
<https://code.claude.com/docs/en/sandboxing>.
