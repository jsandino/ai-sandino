# 0023 — Docker Sandboxes (`sbx`) for an unattended Claude Code loop, and the alternatives

- **Date:** 2026-12-16
- **Status:** Current
- **Question:** Can `sbx` run a headless Claude Code loop in clone mode as a bot account (permission mode, settings, auth, `git push` and `gh pr create`, toolchain), who makes it and on what terms, and how does it compare with Podman and Colima? Follows up the unconfirmed points in [`0021`](0021-docker-sandboxes.md).

---

**Bottom line:** A headless loop is supported: `sbx create --clone` followed by `sbx exec <name> -- claude -p …` is the documented CI flow, and `sbx exec` returns the command's exit status. Three things are not documented and need a hands-on test:

- whether a project's `disableBypassPermissionsMode: "disable"` blocks the bypass flag sbx adds by default;
- whether `git push` over HTTPS works with an injected token;
- whether Chromium runs inside the microVM with the project's Playwright and Lighthouse versions.

`sbx` is proprietary and young: v0.57.0 today, not the 0.4x that [`0021`](0021-docker-sandboxes.md) assumed.

**Recommendation:**
- Drive the loop with `sbx create --name <n> --clone claude .`, then `sbx exec <n> -- claude -p "…" --output-format json --max-budget-usd N --permission-mode dontAsk`. Pass `--permission-mode dontAsk` yourself, because `sbx exec` skips the agent's startup defaults (and with them the implicit `--dangerously-skip-permissions`).
- Use one named sandbox per run, or one per iteration with `sbx rm --force` after each. Reusing a sandbox across iterations isn't documented, but the clone persists while the sandbox exists.
- Credentials:
  - Sign the CLI in with `sbx login` using a Docker PAT.
  - Store an Anthropic API key with `sbx secret set anthropic`, and the bot PAT with `sbx secret set github`. Never use `--command 'gh auth token'`, which exports the maintainer's token.
  - Run with `--no-input` and `--no-progress`.
- Turn off ssh-agent forwarding: `sbx settings set ssh.agentForwardingEnabled false`, then `sbx daemon restart`.
- Build the toolchain as a custom workload or template. The official `sbx/playwright` mixin supplies Chromium; pandoc and LaTeX need an apt layer.
- Run the five hands-on checks under **Caveats** before relying on any of this.

**Key findings:**

*Headless runs*
- The documented CI flow is `sbx create --name ci-task --clone claude .`, then `sbx exec ci-task -- claude --dangerously-skip-permissions -p "…"`, then `git fetch sandbox-ci-task`, then `sbx rm --force ci-task`. (source: https://docs.docker.com/ai/sandboxes/workflows/automation/, confidence: high)
- `sbx exec` returns the inner command's exit status. 125 means the command couldn't run (for example, no such sandbox), and 127 means the executable wasn't found. Without a terminal, a command that needs confirmation exits 1. (same source, confidence: high)
- Results go to stdout, and errors, warnings and progress to stderr, so Claude's `--output-format json` can be captured from stdout. (same source, confidence: medium; how the two interact isn't documented)
- `sbx exec` runs in the foreground only (no `-d`) and skips the agent's startup defaults. (source: https://docs.docker.com/ai/sandboxes/usage/, confidence: high)
- State persists across stop and restart until `sbx rm`, and `sbx rm` deletes the clone. The docs don't say explicitly that the clone survives a stop. (same source, confidence: medium)
- Clone mode:
  - The host repo is read-only at `/run/sandbox/source`, and the host gets a `sandbox-<name>` remote to fetch from. `sbx stop` makes that remote unavailable.
  - Remotes from the host are copied into the clone, and `clone.originFromSource=true` (v0.55) points `origin` at the host repo.
  - `--clone` can only be set when the sandbox is created.

  (sources: https://docs.docker.com/ai/sandboxes/workflows/git/, https://github.com/docker/sbx-releases/releases, confidence: high)

*Permissions and settings*
- `sbx run` starts `claude --dangerously-skip-permissions` and appends any args after `--`. `sbx exec` runs exactly the command given, so `--permission-mode dontAsk` is possible there. (source: https://docs.docker.com/ai/sandboxes/agents/claude-code/, confidence: high for `run`, medium for overriding through `exec`)
- Deny rules apply in every mode, bypass included. Ask rules also still apply in bypass mode, because tools that match an explicit ask rule are among the actions no mode auto-approves. Allow rules have no effect in bypass. (source: https://code.claude.com/docs/en/permission-modes, confidence: high)
- In `dontAsk` mode, a call that matches an ask rule is denied, not prompted. In a `-p` run with nobody to answer a prompt, the call is denied. Since v2.1.302, `claude -p` starts in Manual mode by default. (sources: https://code.claude.com/docs/en/permission-modes, https://code.claude.com/docs/en/permissions, confidence: high for `dontAsk`, medium for the version detail)
- `disableBypassPermissionsMode: "disable"` "works from any scope", so the project file is enough. What Claude does when the bypass flag is passed anyway is not documented: it might refuse to start, ignore the flag or fall back to another mode. (source: https://code.claude.com/docs/en/permissions, confidence: high that it is undocumented)
- Inside sbx only project-level config is available; user-level `~/.claude` isn't imported. Project hooks run by default. That they also run in bypass mode is an inference, not stated. (sources: https://docs.docker.com/ai/sandboxes/faq/, the permission-modes page, confidence: medium)

*Claude auth for unattended runs*
- Store an API key with `sbx secret set anthropic`; for scripted setup, `sbx secret set anthropic --force -t <value>` or `sbx secret import --all`. Secrets live in the macOS Keychain. They apply to every sandbox unless scoped with `--sandbox <name>`, and changes reach running sandboxes without a restart. (sources: https://docs.docker.com/ai/sandboxes/configuration/credentials/, https://docs.docker.com/ai/sandboxes/workflows/automation/, confidence: high)
- The VM sees only placeholders (such as `proxy-managed` or `sbx-cs-<rand>`), never the real value. The exception is an OAuth kit with `passthrough: true`. (credentials page, confidence: high)
- Subscription sign-in is `/login` inside the sandbox, with the token kept on the host. Unattended or repeated OAuth isn't documented: "Unattended runs need bindings created ahead of time, or the credential is withheld." An API key is the safer choice. (credentials page, confidence: high that it is undocumented)
- The `sbx` CLI itself needs `sbx login` with a Docker PAT (`--password-stdin`). A scheduled loop will need to sign in again if that session expires. (sources: the automation page, troubleshooting, confidence: high)

*Git and `gh`*
- `sbx secret set github` makes `gh` work inside the sandbox: the proxy injects the token and it isn't stored in plain text inside. The docs show `gh pr create` from inside a sandbox. (source: https://docs.docker.com/ai/sandboxes/workflows/authentication/, confidence: high)
- The docs never mention a git credential helper or `git push` over HTTPS. One community note says HTTPS push works through proxy injection with no credential config. (source: https://github.com/PublicLedger/gas-ssi-toolkit-fork/blob/develop/CLAUDE.md, confidence: low)
- One third-party PR says a single fine-grained token can't cover both a fork push and a cross-repo PR. (source: https://github.com/openemr/openemr/pull/14193, confidence: low) [`0022`](0022-bot-account-merge-block.md) already rules out fine-grained tokens for the fork model and picks a classic `public_repo` PAT.
- To turn off ssh-agent forwarding, run `sbx settings set ssh.agentForwardingEnabled false`, then `sbx daemon restart`. This corrects [`0021`](0021-docker-sandboxes.md), which said it wasn't documented. Outbound SSH is still subject to the network policy. (source: the credentials page, confidence: high for the key; the `false` value is inferred)

*Toolchain*
- There is an official Playwright mixin, `--kit docker.io/sbx/playwright:1.61.1`. It installs Playwright and Chromium inside the microVM and allows only Playwright's browser download hosts. Kits are fixed when the sandbox is created. (sources: https://docs.docker.com/ai/sandboxes/customize/, https://docs.docker.com/ai/sandboxes/customize/use-kits/, confidence: medium that Chromium actually runs; the docs say so, but nobody has tested it here)
- The project pins its own `@playwright/test`, which expects its own browser build, so the mixin's version may not match. (source: https://github.com/abrose/sbx-kit-playwright, confidence: low)
- A custom base image extends `dhi.io/sbx-templates:shell`, which needs `docker login dhi.io`. (source: https://docs.docker.com/ai/sandboxes/customize/author/base-images/, confidence: high)
  - The image needs curl, git, CA certificates, `/bin/sh` and `/bin/bash`, a non-root `agent` user (UID 1000, home `/home/agent`), an ENTRYPOINT or CMD, and the `com.docker.sandbox/sbx@1` label.
  - System packages are installed as root (apt), and then the image switches to `agent`.
  - The image is defined by a `.dockerfile` and a `.yaml` descriptor (`schemaVersion: "3"`, `kind: workload`) in one directory.
- The alternative is a template: stop the sandbox, `sbx template save <sbx> name:v1`, then `sbx run -t name:v1 claude`. A template captures the filesystem only. Set secrets with `sbx secret set`, not inside the image, and note that the agent user's `~/.claude/settings.json` isn't kept. (source: https://docs.docker.com/ai/sandboxes/usage/, confidence: high)
- Kit format v3 needs sbx v0.45 or later. Formats v1 and v2 are deprecated as of v0.57, `sbx kit add` is deprecated, and `--kit` is marked experimental. (sources: the customize page, https://github.com/docker/sbx-releases/releases, confidence: high)

*The product*
- **Maker and licence:** Docker, Inc., proprietary. The `docker/sbx-releases` repo is public for releases and issues, but the code isn't open source. (source: https://github.com/docker/sbx-releases, confidence: high)
- **Version:** v0.57.0 (16 Dec), after v0.56.0 (9 Dec), v0.55.2 (8 Dec) and v0.55.0 (30 Nov). Releases come roughly weekly, each with release candidates, plus nightlies. Any version pinned in an ADR will go stale fast. (source: https://github.com/docker/sbx-releases/releases, confidence: high)
- **Maturity and support:** not labelled beta or GA anywhere, and some features are marked experimental (`--kit`, `set-custom`). Support is through GitHub issues only, with no stated SLA. (sources: the same repo and its issues, confidence: high)
- **Pricing and telemetry:** the CLI and local sandboxes are free, commercial use included; cloud compute and org governance are paid. A Docker account is required. Telemetry is on by default (command name, duration, host OS, Docker account ID) and can be turned off with `sbx settings set telemetry.disabled true`. (sources: https://docs.docker.com/ai/sandboxes/, https://docs.docker.com/ai/sandboxes/faq/, confidence: high)

*Podman and Colima*
- **Colima:** MIT-licensed and widely used, with support for multiple instances. Its only listed networking feature is automatic port forwarding; it has no egress filtering. (source: https://github.com/abiosoft/colima, confidence: medium)
- **Podman:** on macOS it "requires a Linux virtual machine". The default provider is libkrun, with applehv as the alternative, and it supports multiple machines. (sources: https://podman-desktop.io/docs/podman/creating-a-podman-machine, https://docs.podman.io/en/latest/markdown/podman-machine.1.html, confidence: medium)
- In both, every container on a machine or profile shares that one VM. That is how they're designed, but their docs don't say it outright. Neither has built-in egress filtering. (confidence: medium, from the researcher's general knowledge and the absence of evidence)

| | Podman / Colima | sbx |
|---|---|---|
| Isolation | Containers inside one Linux VM per machine or profile (Podman: libkrun by default; Colima: a Lima VM), all sharing that VM | A separate microVM per sandbox, with its own kernel and Docker daemon |
| Credentials | Passed in (env var, file or mount); the agent can read them | A host proxy adds them to outgoing request headers; the VM sees placeholders (except OAuth kits with `passthrough: true`) |
| Network | Open by default, with no built-in egress filtering; you add your own firewall or proxy | Denied by default through a host proxy, with Balanced and Locked Down presets and `sbx policy allow network`; the default allowlist is broad, so prune it |
| Repo access | A bind mount you set up (can be read-only) | A read-write direct mount, or `--clone` (a private clone, with the host repo read-only at `/run/sandbox/source`); clone mode isn't allowed from a worktree |
| Claude Code | You build the image and the launch command | Built in (`sbx run claude`), which starts in bypass mode; `sbx exec` lets you set your own flags |
| Maturity | Podman: mature. Colima: MIT-licensed and long established | Young: v0.57 (16 Dec), proprietary, near-weekly releases, no beta or GA label, support through GitHub issues |
| VS Code | Dev Containers work | Not documented; assume terminal only |

**Caveats:**
- Five things need a hands-on test, in this order:
  1. Does `claude --permission-mode dontAsk -p` work through `sbx exec` with the project's `disableBypassPermissionsMode: "disable"`? What does passing `--dangerously-skip-permissions` do: refuse, ignore or fall back?
  2. Do the gate-file `ask` rules deny in `-p`? The Claude Code inside sbx is newer than the local 2.1.86.
  3. Do `git push` over HTTPS and `gh pr create` work with only `sbx secret set github` and the bot's PAT, including pushing to the bot's fork?
  4. Does the clone survive `sbx stop` and a restart, and does `--output-format json` arrive cleanly on stdout?
  5. Does Chromium run under Apple-silicon virtualization with the project's Playwright and Lighthouse versions?
- **A version inconsistency:** the summary says `-p` starts in Manual mode since Claude Code v2.1.302, but it also reports the docs showing a 2.1.267 image inside sbx. Check the version inside the sandbox rather than trusting either number.
- The doc pages were summarized by a fetch model, so the wording is paraphrased. The Claude Code settings reference was too large to read in full, which is why the startup behaviour of `disableBypassPermissionsMode` is unconfirmed.
- Two points are inferences, not documented: that hooks run in bypass mode, and that `ssh.agentForwardingEnabled` takes `false`.
- The `docker.io/sbx/claude` image and the Playwright mixin versions will move, so pin them.
- Release and cadence facts were fetched on 2026-12-16. v0.57.0 may already behave differently from what the docs describe.
