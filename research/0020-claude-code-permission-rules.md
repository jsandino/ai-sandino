# 0020 — Enforcing the agent's Never list: Claude Code permissions, hooks, sandbox and GitHub

- **Date:** 2026-12-07
- **Status:** Current
- **Question:** How far can Claude Code permission rules, hooks and the sandbox enforce the CLAUDE.md Never list (no push to main, no merge, no `--no-verify`, no gate-file edits, no bypass mode), how stable are they across releases, and which GitHub-side controls give hard backstops?

---

**Bottom line:** Claude Code `deny` rules and PreToolUse hooks are guardrails, not boundaries. The docs say Bash deny rules are "not a security boundary", and `git -C . push` explicitly slips past `Bash(git push *)`. Real enforcement of "never merge" and "never push to main" must come from GitHub credentials. For gate files it must come from the sandbox plus Edit deny rules, with hooks for argument-level checks.

**Recommendation:**
1. **Credentials (the only hard fix for merge).** Stop giving the agent the maintainer's `repo` OAuth token.
   - Best fit: a bot account that forks the repo, pushes to its fork and opens PRs against upstream, with read or triage access only on upstream. It can't merge or push to upstream.
   - With required approvals set to 1, a bot-authored PR can be approved by the maintainer. The maintainer's own PRs would then need him as an admin bypass actor in pull-request mode.
   - A fine-grained PAT is not enough: merging needs Contents: write, and so does pushing.
   - Cheaper interim step: the human pushes and opens PRs and the agent has no `gh` auth. If `gh` stays on, add `Bash(gh pr merge*)`, `Bash(gh api *)` and `Bash(curl *)` deny rules plus a hook. These are best-effort only.
2. **Settings (`.claude/settings.json`), layered:**
   - `deny` for `Bash(git push*)` variants and `Bash(gh pr merge*)`.
   - `Edit(...)` deny for each gate path: `Edit(.github/**)`, `Edit(.claude/**)`, `Edit(lefthook.yml)`, `Edit(lighthouserc.json)`, `Edit(tools/**)`, `Edit(vitest.config.ts)`, `Edit(playwright.config.ts)`.
   - `permissions.disableBypassPermissionsMode: "disable"`.
   - `sandbox` with `enabled: true`, `allowUnsandboxedCommands: false`, `failIfUnavailable: true` and `filesystem.denyWrite` listing the gate paths. Seatbelt on macOS needs no install. The sandbox already write-denies `.claude`. The path form `denyWrite` takes is unconfirmed: test it.
3. **PreToolUse hook (exit 2 or a JSON deny):** for argument-level checks on `tool_input.command`.
   - Commit flags: `--no-verify`, `-n` on commit.
   - Git forms: `push`, `-C`/`-c`, `/usr/bin/git`.
   - GitHub merges: `gh pr merge`, `gh api .*merge`.
   - Bypass and wrappers: `--dangerously-skip-permissions`, `sh -c`/`bash -c`.
   - Edit paths: the `Edit|Write|NotebookEdit` tools.
4. **Headless:** don't use `--bare`, which skips hooks. Use a worktree, a dedicated bot credential, `--permission-mode dontAsk`, an explicit `--allowedTools` list and `--disallowedTools` for the deny set.
5. **Pin the version:** `curl -fsSL https://claude.ai/install.sh | bash -s <version>`, plus `env.DISABLE_AUTOUPDATER=1` (or `DISABLE_UPDATES=1`, which also blocks `claude update`).
6. **Loophole:** a repo admin's `repo`-scoped token can edit or disable the ruleset via the API. Use a non-admin credential for the agent.

**Key findings:**

*Bash patterns*
- `*` matches any text including spaces. A trailing ` *` also matches the bare command. The space before `*` is the word boundary: `Bash(ls *)` doesn't match `lsof`, but `Bash(ls*)` does. `Bash(ls:*)` is the same as `Bash(ls *)`. (source: https://code.claude.com/docs/en/permissions, confidence: high)
- Compound commands are split on `&&`, `||`, `;`, `|`, `|&`, `&` and newlines. Deny and ask rules match if any subcommand matches, including inside subshells, `$()` and control-flow bodies. An allow needs every part allowed. (source: same, confidence: high)
- Stripped wrappers: `timeout`, `time`, `nice`, `nohup`, `stdbuf`, `command`, `builtin`, `noglob` and bare `xargs`. A deny rule matches past any leading `VAR=val`. (source: same, confidence: high)
- Acknowledged bypasses: `git push *` doesn't stop `git -C . push` or `git -c push.default=current push`, and `rm *` doesn't stop `/bin/rm` or `bash -c '…'`. The docs say a deny or ask rule "isn't a security boundary". (source: same, confidence: high)
- The changelog shows repeated fixes to deny matching (exec wrappers now matched; compound commands stricter), and one change was reverted a release later. (source: https://code.claude.com/docs/en/changelog, confidence: medium)

*Edit/Read path rules and the sandbox*
- Path syntax is gitignore-style:
  - `//abs/path` is absolute and `~/` is home.
  - `/path` is relative to the settings source, so the project root for `.claude/settings.json`.
  - `path` or `./path` is relative to cwd, and a bare filename matches at any depth.

  (source: https://code.claude.com/docs/en/permissions, confidence: high)
- `Edit` rules cover every built-in editing tool (Write, NotebookEdit, legacy MultiEdit). `Write(path)`, `Grep(path)` and `Glob(path)` rules match nothing, so use `Edit`/`Read`. (source: same, confidence: high)
- Edit deny rules also apply to Bash redirect targets (`>`, `>>`, `2>`), `tee` and recognised `cat`/`sed` forms, but only for commands Claude Code can parse. Scripts (python/node) can still write denied files, so the docs recommend the sandbox with the unsandboxed retry turned off. (source: same, confidence: high)
- The sandbox is off by default, and `sandbox.enabled` turns it on. macOS uses built-in Seatbelt and Linux uses bubblewrap. It wraps Bash and its children only, not Read/Edit/Write, hooks or MCP. (source: https://code.claude.com/docs/en/sandboxing, confidence: high)
- Sandbox keys:
  - `filesystem.allowWrite`, `denyWrite`, `allowRead`, `denyRead`;
  - `allowUnsandboxedCommands: false` stops the `dangerouslyDisableSandbox` retry;
  - `failIfUnavailable: true` aborts startup instead of running unsandboxed.

  In `dontAsk` the unsandboxed retry is denied. (source: same, confidence: high)
- Protected paths (`.git`, `.claude`, `lefthook.yml`, etc.) prompt or deny in `dontAsk`, default and acceptEdits modes, but are allowed in `bypassPermissions`. (source: https://code.claude.com/docs/en/permission-modes, confidence: medium)
- The sandbox doesn't restrict the network by default, so `gh` and `git push` over HTTPS still work. The network allowlist keys were not verified. (source: https://code.claude.com/docs/en/sandboxing, confidence: medium)

*Precedence*
- The order is deny, then ask, then allow, and the first match wins. Rules merge across managed, user, project and local settings and CLI flags. A deny at any level can't be overridden by `--allowedTools` or a lower scope. (source: https://code.claude.com/docs/en/permissions#settings-precedence, confidence: high)
- Deny rules apply in every mode, including `bypassPermissions`. (source: https://code.claude.com/docs/en/permission-modes, confidence: high)
- `permissions.disableBypassPermissionsMode: "disable"` works from any scope. Only managed settings are tamper-proof. `--dangerously-skip-permissions` equals `--permission-mode bypassPermissions`. (source: https://code.claude.com/docs/en/permissions, confidence: high)
- `dontAsk` auto-denies anything that would prompt. Allow rules and PreToolUse hooks can still approve calls. (source: https://code.claude.com/docs/en/headless, confidence: high)
- A project `deny` can be removed if the agent edits `.claude/settings.json` through a path that isn't denied. Deny `Edit(.claude/**)` and sandbox-deny the same path. (source: https://code.claude.com/docs/en/permissions, confidence: medium)

*Hooks*
- A PreToolUse hook blocks a call by exiting 2 (stderr goes back to the model) or by returning a JSON `permissionDecision: "deny"`. Exit 0 with no output defers to the normal flow. Matchers take a `|` list or a regex. (source: https://code.claude.com/docs/en/hooks, confidence: high)
- A hook "allow" can't override a matching deny or ask rule. (source: https://code.claude.com/docs/en/permissions, confidence: high)
- A timeout doesn't block unless `onFailure: "block"` is set. (source: https://code.claude.com/docs/en/hooks, confidence: medium)
- Hooks run under `-p` unless `--bare` is passed. (source: https://code.claude.com/docs/en/headless, confidence: high)
- For argument-level checks like `--no-verify`, a hook reading the full command is the documented route. (source: https://code.claude.com/docs/en/hooks, confidence: high)

*Version pinning*
- Native installer: `curl -fsSL https://claude.ai/install.sh | bash -s <version>`, or npm `@anthropic-ai/claude-code@<version>`.
- `env.DISABLE_AUTOUPDATER: "1"` stops auto-updates. `DISABLE_UPDATES` also blocks `claude update`.
- Managed settings can set `requiredMinimumVersion` and `requiredMaximumVersion`.

  (source: https://code.claude.com/docs/en/setup, confidence: high)

*GitHub*
- Merging via the REST API needs Contents: write on a fine-grained PAT, not Pull requests: write. (source: https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens, confidence: high)
- Write roles can merge and Triage roles can't (org repos). A personal-repo collaborator is write or read only. (source: https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization, confidence: high)
- A PR author can't approve their own PR. With one required approval, a bot author plus the maintainer as reviewer works, but the maintainer's own PRs deadlock unless he is a bypass actor. (source: https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/reviewing-changes-in-pull-requests/approving-a-pull-request-with-required-reviews, confidence: high)
- CODEOWNERS review can be required in rulesets. It can't tell the agent and the maintainer apart while they share one identity. (source: https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners, confidence: medium)
- The "Restrict file paths" push rule is documented only for private or internal repositories, and it also applies to the maintainer's pushes. (source: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets, confidence: medium)

**Caveats:**
- The fetched docs describe versions well past the locally installed 2.1.86. That build may lack the newer deny-matching fixes (wrapper-aware deny, tee and redirect checks). Pinning an old version trades stability for missing fixes, so test each rule on the pinned build.
- Unconfirmed:
  - the path form for `sandbox.filesystem.denyWrite`;
  - whether a network allowlist blocks `gh`;
  - ruleset availability on free personal repos;
  - whether self-approval rules apply to a CODEOWNERS review;
  - sandbox behaviour under `-p`.
- The hooks and permission-modes pages were truncated in the fetch: recheck `onFailure` and the `-p` hook text against the originals.
