# 0021 — Docker Sandboxes (`sbx`) as isolation for Claude Code on macOS

- **Date:** 2026-12-08
- **Status:** Current
- **Question:** Would Docker Sandboxes isolate Claude Code so that it can push a PR as a bot account and nothing more, can't reach the maintainer's credentials, and can't change the gate files, on macOS (Apple silicon)?

---

**Bottom line:** Docker Sandboxes is a microVM product with a real credential proxy: the host keychain, env and tokens never enter the VM. That fixes the keychain gap found in Claude Code's Seatbelt sandbox ([`0020`](0020-claude-code-permission-rules.md)). But the default direct mount gives the agent read-write access to the whole workspace, with no way to make parts of it read-only, and it doesn't work with git worktrees. It meets the credential goals cleanly, and the gate-file goal only through a clone-mode workflow plus server-side controls.

**Recommendation:** Treat it as a strong candidate for credential isolation, using **clone mode from the main checkout** rather than a worktree.
- Store a bot account's token with `sbx secret set-custom --host github.com --env GH_TOKEN` (or `sbx secret set github`). Don't use the docs' `--command 'gh auth token'` example, which exports the maintainer's token.
- In clone mode the host repo is read-only at `/run/sandbox/source`, and the agent works in a private in-VM clone. Its edits never reach the host tree, so it can't alter local gate files. Gate files in the PR are covered server-side (branch protection, CODEOWNERS, required review).
- Prototype before committing to it: `sbx run --clone claude . -- -p "…"`. Headless `-p` behaviour is undocumented.
- Don't plan on VS Code integration: it's undocumented and probably terminal-only.

**Key findings:**

*What it is*
- Each sandbox is a microVM with its own kernel, Docker daemon and image cache, isolated by the hypervisor. (source: https://docs.docker.com/ai/sandboxes/architecture/, confidence: high)
- The CLI is `sbx`, not `docker sandbox`: `run`, `ls`, `stop`, `rm`, `exec`, `policy`, `secret`, `template save`, `port publish`. (source: https://docs.docker.com/ai/sandboxes/get-started/, confidence: high)
- macOS needs Sonoma 14 or later on Apple silicon. Install with `brew install docker/tap/sbx` and sign in to Docker. Docker Desktop is not required. (source: https://docs.docker.com/ai/sandboxes/install/, confidence: high)
- The CLI and local compute are free, including for commercial use. Cloud compute and central admin policy are paid. (source: https://docs.docker.com/ai/sandboxes/faq/, confidence: high)
- Maturity: the docs don't say beta or GA. Version numbers (0.4x) suggest a young, fast-moving product. (source: https://docs.docker.com/ai/sandboxes/troubleshooting/, confidence: medium)

*Workspace*
- Direct mode (the default) is a read-write virtiofs passthrough at the same absolute path. Changes appear on the host immediately. (source: https://docs.docker.com/ai/sandboxes/architecture/, confidence: high)
- **Worktrees don't work.** Clone mode is rejected from a non-main worktree. Direct mode can't resolve a worktree's `.git` pointer, so git is unavailable inside. (sources: https://docs.docker.com/ai/sandboxes/usage/, https://docs.docker.com/ai/sandboxes/workflows/git/, confidence: high)
- Only *extra* workspaces take `:ro`. There's no documented way to make `.github/` or `.claude/` read-only inside the primary workspace. (source: https://docs.docker.com/ai/sandboxes/usage/, confidence: high)
- The docs warn that in direct mode the agent can plant git hooks, CI config or Makefile scripts that later run on the host. (source: https://docs.docker.com/ai/sandboxes/security/, confidence: high)

*Credentials*
- A host-side proxy injects credentials into outbound HTTP headers. The VM sees only placeholders. Secrets live in sbx's own keychain entries, and the host env isn't exposed. (source: https://docs.docker.com/ai/sandboxes/security/, confidence: high)
- SSH keys can't be read, but **ssh-agent forwarding is on by default**, so the agent can request signatures from keys loaded in the host agent. How to turn forwarding off isn't documented. (source: https://docs.docker.com/ai/sandboxes/configuration/credentials/, confidence: high)
- Injection covers headers only. Git over HTTPS with an injected token should work, but this is unconfirmed. (source: same, confidence: medium)
- Claude auth: a subscription via `/login` (OAuth, token stays on the host), or an API key via `sbx secret set anthropic`. Unattended OAuth for a headless loop is undocumented. (source: https://docs.docker.com/ai/sandboxes/agents/claude-code/, confidence: high; headless: low)

*Network*
- Deny by default, with all outbound TCP going through a host proxy. Presets are Balanced and Locked Down, and `sbx policy allow network <host>` adds rules. The default allowlist is broad (e.g. `*.googleapis.com`), so prune it. Git over SSH needs an explicit rule, so prefer HTTPS. (sources: https://docs.docker.com/ai/sandboxes/security/, https://docs.docker.com/ai/sandboxes/troubleshooting/, confidence: high)

*Toolchain and persistence*
- Kits supply the environment, and mixins add tools (a Playwright mixin exists). A custom base image is possible, and `sbx template save` snapshots a configured sandbox. Node, LaTeX and pandoc would need installing. (source: https://docs.docker.com/ai/sandboxes/customize/, confidence: high)
- State survives stop and restart until `sbx rm`. In clone mode, `sbx rm` deletes the clone, so push first. (source: https://docs.docker.com/ai/sandboxes/architecture/, confidence: high)

*Claude Code inside*
- **Bypass permissions is the default:** it starts `claude --dangerously-skip-permissions`, treating the VM as the boundary. Args after `--` are appended. Overriding the bypass flag isn't documented. (source: https://docs.docker.com/ai/sandboxes/agents/claude-code/, confidence: high)
- User-level `~/.claude` isn't imported. Project `.claude/settings.json` and CLAUDE.md are available, but hooks and `-p` aren't confirmed. (source: same, confidence: medium)

*Gotchas*
- VS Code: undocumented, so assume terminal-only; the Claude Code extension runs on the host. (confidence: low)
- Large repos make git slow in direct mode. Ports are published with `--publish` or `sbx port publish`. GPG signing is unavailable. `sbx run --rm` returns the agent's exit status. (sources: https://docs.docker.com/ai/sandboxes/usage/, https://docs.docker.com/ai/sandboxes/troubleshooting/, confidence: high)

**Caveats:**
- The doc pages were summarized by a fetch model, so verify the key claims with `sbx` itself. Unconfirmed:
  - `-p` combined with the bypass flag, and hooks;
  - overriding the flag with `--permission-mode`;
  - `gh pr create` and `git push` over HTTPS with an injected token;
  - turning off ssh-agent forwarding.
- The docker.com product page wasn't fetched, and the CI/headless docs page returned 404.
