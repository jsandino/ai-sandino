# Development

How to work on this project: commands, git workflow, and the checks that
guard each change. Tools to install first: [`prerequisites.md`](prerequisites.md).

---

## make

Every command (run, build, check and dependency changes) goes through `make`,
for humans and agents, locally and in CI. The command that passes on your
machine is the command CI runs ([ADR 0005](decisions/0005-make-command-interface.md)).

`make help` lists every target with its description.

| Target | Runs |
|---|---|
| `make ci` | `npm ci`: install dependencies exactly as locked (also installs the git hooks) |
| `make install PKG=x` | `npm install x`: add a runtime dependency |
| `make dev-install PKG=x` | `npm install -D x`: add a dev dependency |
| `make uninstall PKG=x` | `npm uninstall x` |
| `make dev` | Astro dev server |
| `make build` | Production build into `dist/` |
| `make format` | Format code and config with Prettier (rewrites files) |
| `make format-check` | Fail if any file is not formatted (CI) |
| `make lint` | Fail on any ESLint error or warning (CI) |
| `make lint-fix` | Apply ESLint's automatic fixes (rewrites files) |
| `make typecheck` | `astro check` on the whole project; fails on errors or warnings |
| `make linkcheck` | Internal links and anchors in `dist/` and the repo's Markdown |
| `make lighthouse` | Lighthouse audit of `dist/` against the score thresholds |
| `make test-unit` | Vitest unit tests in `tests/unit/` |
| `make test-e2e` | Playwright + axe tests in `tests/e2e/`, against `astro preview` of `dist/` (build first); `GREP=<pattern>` runs only matching tests |
| `make test` | `test-unit`, then `test-e2e` |
| `make test-count` | How many test calls (`it(`, `test(`) the files in `tests/` contain; the Stage 2 loop halts a run that ends with fewer than it started with |
| `make browsers` | Install the Chromium headless shell the e2e tests use (once per Playwright version) |
| `make pdf-check` | Fail if any guide's source changed after its PDF was last rebuilt |
| `make pdf` | Rebuild every guide's `public/<guide>.pdf`; `GUIDE=<guide>` rebuilds only that one (see [`guide-format.md`](guide-format.md)) |
| `make clean` | Remove `build/` intermediates (keeps the committed PDF) |
| `make merged` | After a PR merges: switch to `main`, pull, delete the branch (see [Git workflow](#git-workflow)) |
| `make help` | List targets |

### Conventions

- **Recipes are one-line aliases.** As soon as a target needs logic (a
  guard, a condition, `||`, `test`), the logic moves into a bash script in
  `scripts/` and the target calls it. The Makefile stays readable at a glance.
- **Names mirror the underlying tool** (`ci`, `install`, `dev-install`,
  `uninstall`), so nothing needs translating.
- **Hooks call the scripts, not `make`.** `make` is the interface for
  people, agents and CI. `lefthook.yml` calls the scripts behind the
  targets directly, so it can pass staged file lists as separate
  arguments; through a make variable, paths with spaces would break.
- **Every target has a `## description` comment.** That's what `make help`
  prints.
- **Missing a command? Add a target** rather than calling npm or npx
  directly.
- Pass arguments as variables (`make <target> PKG=…`). Bare words after the
  target name are treated as more targets.

### Dependency audit

`make ci` prints npm's audit summary after every install. Last triaged on
2026-12-24 (phase 004, step 7): 49 findings down to 11, by `npm audit fix`
(lockfile only) and upgrading `@lhci/cli` to 0.18. The 11 left are
accepted:

| Chain | Comes from | Why it's accepted |
|---|---|---|
| `domutils`, `css-what`, `css-select` (2 high) | `astro` → `svgo`, which optimises SVGs at build time | CPU or stack exhaustion on deeply nested documents; `svgo` only processes this repo's own SVGs |
| `glob`, `minimatch` | `linkinator`, `remark-cli`, `remark-validate-links` | Pattern-matching DoS in link checkers that read only this repo's files |

They clear when Astro updates `svgo` and linkinator and remark update
`glob`: check again when upgrading those. **Never run
`npm audit fix --force` here**: for both chains it downgrades a major
version (Astro 7 to 5, `remark-validate-links` 13 to 12).

---

## Git workflow

[ADR 0004](decisions/0004-branch-pr-workflow.md)

1. Branch from an up-to-date `main`: `feat/…`, `fix/…`, `chore/…`, `docs/…`.
2. Commit using [Conventional Commits](https://www.conventionalcommits.org/):
   an imperative title, then one paragraph on **why**.
3. Push and open a PR. CI runs, and Cloudflare posts a preview deploy.
4. Javier reviews and merges: **rebase merge** by default, for PRs whose
   commits each stand on their own; **squash merge** for PRs whose commits
   don't. Agents never merge.
   GitHub deletes the remote branch automatically.
5. Clean up with `make merged` (from the Claude console: `!make merged`).
   It checks the PR is merged, switches to `main`, fast-forwards it and
   deletes the local branch. Already on `main`? `make merged BRANCH=<name>`.
6. `main` is protected: no direct pushes, and CI must pass before merging.

### Branch protection

GitHub ruleset **`protect-main`** (Settings → Rules → Rulesets), applied by
hand. Agents never change it.

| Setting | Value |
|---|---|
| Target | Default branch, enforcement **Active** |
| Bypass list | Empty, so admins can't bypass it either |
| Restrict deletions / Block force pushes | On |
| Require a pull request | On; 0 approvals; merge methods **rebase** and **squash** |
| Require status checks | `site`, `pdf` (the CI jobs) |

---

## Enforcement layers

Each layer catches a different class of mistake, as early as possible.

| Layer | Tool | Runs on | Status |
|---|---|---|---|
| L1: format & lint | Prettier (Astro + Tailwind plugins), ESLint (`eslint-plugin-astro`) | Pre-commit with auto-fix; CI in check mode | available (Prettier skips Markdown, see `.prettierignore`) |
| L2: types | `astro check` (strict TS; TypeScript 6.x per [ADR 0011](decisions/0011-pin-typescript-6.md)) | Pre-commit + CI | available |
| L3: project checks | Scripts in `tools/` | Pre-commit + CI | Added only when a rule earns one |
| L4: tests | Vitest (unit, Astro Container API) and Playwright with axe (end to end, WCAG 2.2 AA) ([ADR 0013](decisions/0013-test-layers.md)) | Unit: pre-commit + CI. End to end: CI only (needs a build and a browser) | available |
| CI gates | format, lint, types, unit tests, build, links, Lighthouse, end-to-end tests, PDF freshness (see [CI](#ci)) | Every PR | available |
| PDF freshness | `scripts/precommit-build-pdf.sh` | Pre-commit | available |
| Agent commands | `.claude/settings.json` denies direct `npm`/`npx`/`pnpm`/`yarn` and `node_modules/.bin/*` calls, so agents go through `make`; `git reset --hard` and `git clean -f`, which destroy uncommitted work; and the Never list's push-to-`main`, force-push, merge, `--no-verify` and bypass-mode forms. It asks before any edit to a gate file. Guard rails, not a security boundary ([ADR 0022](decisions/0022-guard-rails-and-isolation-by-mode.md)) | Every agent session | available |

Hooks are defined in `lefthook.yml` and installed automatically when the
project's dependencies are installed (`make ci`). That relies on
`allowScripts` in `package.json`: the npm that ships with Node 24 runs a
package's install script only if it is listed there with `true`, and
warns about any it doesn't list. Lefthook's script installs the hooks.
`fsevents` is `false`
because it ships prebuilt and its script would only recompile it. When a
check fails, its message says
what rule broke, where, why, and how to fix it. Fix the cause; never
`--no-verify` around it.

If a commit fails with "failed to save unstaged changes", a file has both
staged and unstaged edits (a Lefthook bug with `git diff --output`). Stage
the whole file (`git add <file>`), or set the unstaged edits aside, then
commit again.

### The PDF hook

For each guide with files staged under `src/content/<guide>/`, and only
those, the hook:

| Situation | Action |
|---|---|
| PDF not staged | Rebuilds and stages `public/<guide>.pdf` |
| PDF staged and newer than every staged source file of that guide | Skips; you already built it |
| PDF staged but older than a staged source file of that guide | Rebuilds and stages it |

A build failure blocks the commit, naming the guide and the failing chapter;
the full log is in `build/<guide>/build-pdf.log`. A change to the pipeline
itself (`scripts/build-pdf.sh`, `scripts/pdf/`) does **not** trigger the
hook; run `make pdf` yourself and commit the PDFs.

`make pdf-check` (the CI `pdf` job) is the backstop: for every guide, it
fails if a commit touching `src/content/<guide>/` comes after the last
commit that changed `public/<guide>.pdf`.

---

## CI

`.github/workflows/ci.yml` runs on every PR to `main`
([ADR 0010](decisions/0010-ci-checks-and-gates.md),
[ADR 0013](decisions/0013-test-layers.md)). Every step is a `make`
target, so any failure can be reproduced locally with the same command.

| Job | Steps | Notes |
|---|---|---|
| `site` | `make ci` → `make format-check` → `make lint` → `make typecheck` → `make test-unit` → `make build` → `make linkcheck` → `make lighthouse` → `make browsers` → `make test-e2e` | Lighthouse reports are uploaded as the `lighthouse-reports` artifact, even on failure; the Playwright report as `playwright-report` when the job fails. Browsers are installed on every run, with no cache |
| `pdf` | `make pdf-check` | Checks out full history (`fetch-depth: 0`) to compare commit order |

**Link check:** internal links and anchors only, in `dist/` (linkinator,
[ADR 0024](decisions/0024-linkinator-for-dist-links.md)) and
in `README.md`, `CLAUDE.md`, `docs/` and `research/` (remark-validate-links,
configured in `.remarkrc.mjs`). The guide source is excluded because it's
print-only.

**Lighthouse thresholds** (`lighthouserc.json`): mobile, median of 3 runs.
Accessibility, best practices and SEO must score at least 0.95, and
performance at least 0.90. A failing page is listed with its category; the
HTML reports are in `.lighthouseci/` locally, or in the artifact on CI.

**End-to-end tests:** run `make browsers` once locally (and again after
Playwright is upgraded), then `make build && make test-e2e`. Locally,
Playwright reuses a preview server already running on port 4322 (not
4321, so a running `make dev` is never mistaken for it). The axe
check fails on any WCAG 2.2 AA violation and lists each rule id, node and
help URL.

---

## Stage 2 loop setup

One-time setup for the headless loop, applied by hand by Javier
([ADR 0023](decisions/0023-stage-2-loop-design.md)). Agents never change it.

### Bot account

| Item | Value |
|---|---|
| Account | `jsandinobot`, a machine account with two-factor authentication on |
| Fork | `jsandinobot/ai-sandino`, created with `main` only and never synced; run branches start from `upstream/main` |
| Access to `jsandino/ai-sandino` | None: not a collaborator, here or on any other repo, so it can't merge |
| Token | Classic PAT "ai-sandino Stage 2 loop", scope **`public_repo` only** (no `repo`, `workflow` or `admin:*`). Kept in Javier's password manager and in `sbx`, never in the repo |
| Token expiry | 2027-03-16. Rotate before then: generate a new token with the same scope, replace it in `sbx`, update this date, delete the old one |

Keep the token at `public_repo`. Some `gh` commands read more than they
change and need wider scopes: `gh pr edit` reads the PR's reviewers and
teams, which needs `read:org`, so `loop.sh` sets the PR body with
`gh api -X PATCH …/pulls/<n>` instead. Work around such a command; don't
widen the token.

To check the bot still has no access: `gh api repos/jsandino/ai-sandino/collaborators --jq '.[].login'`
should list only `jsandino`.

### Merge block

The bot can't merge because it has no access to `jsandino/ai-sandino`
([research 0022](../research/0022-bot-account-merge-block.md)); no ruleset
change is involved, and [`protect-main`](#branch-protection) stays as it is.

| Setting | Value |
|---|---|
| Settings → Actions → General → Approval for running fork pull request workflows from contributors | **Require approval for all external contributors**, so no bot PR runs CI until Javier clicks **Approve and run** |

To check: `gh api repos/jsandino/ai-sandino/actions/permissions/fork-pr-contributor-approval`
should return `"approval_policy":"all_external_contributors"`. The spike
(phase 002, step 14.8) confirms in practice that the bot's token can open a
PR from the fork but not merge it.

### Sandbox host (`sbx`)

Docker Sandboxes on Javier's Mac (macOS 15.6, Apple silicon), set up once
([research 0023](../research/0023-sbx-headless-loop.md)). Every setting,
secret and rule below is **global**, so it applies to any sandbox on this
Mac, not only the loop's.

| Item | Value |
|---|---|
| Install | `brew install docker/tap/sbx`, **v0.57.0** (build `9d19048`). Releases are about weekly: upgrade on purpose, then re-run the spike's checks |
| Docker sign-in | `sbx login` (interactive, in the browser). Docker Desktop is **not** needed, and may be quit. The sign-in **expires**: `sbx diagnose` still reports "authenticated", but sandboxes then fail to start with `mount policy denied … fs:mount:read`, and the daemon log (`~/Library/Application Support/com.docker.sandboxes/sandboxes/sandboxd/daemon.log`) shows `authentication_required`. Fix: `sbx logout`, then `sbx login` |
| Settings | `telemetry.disabled true`, `ssh.agentForwardingEnabled false` (the bot pushes over HTTPS), `browser.enabled false` (sandboxes can't open URLs in the host's browser), then `sbx daemon restart` |
| Secret `github` | The `jsandinobot` token (see [Bot account](#bot-account)), stored with `sbx secret set github` at the prompt. Never `--command 'gh auth token'`, which stores Javier's token |
| Secret `anthropic` | API key `sbx-stage-2-loop` in the Claude Console workspace `ai-sandino-loop`, which has a **monthly spend limit of US$20**. Separate from Javier's subscription |
| Network policy | `sbx policy init deny-all`, then allow only `api.anthropic.com:443`, `github.com:443`, `api.github.com:443` and `registry.npmjs.org:443` |

Add a host only when `sbx policy log` shows the loop blocked on it, and add
it to the list above with the reason. To check the current state:
`sbx settings ls`, `sbx secret ls` (values are never shown) and
`sbx policy inspect local-policy`. `sbx` also has built-in filesystem rules
(read and write on `**`) that the CLI can't change; the
[boundary self-test](#boundary-self-test) checks on every loop run that a
clone-mode sandbox still can't write to the host repo.

Two `sbx` behaviours to expect ([ADR 0025](decisions/0025-stage-2-spike-results.md)):

- **Idle sandboxes stop on their own.** The next `sbx exec` starts them
  again, and their clone is kept.
- **Removed sandboxes leave refs behind.** When a sandbox is removed, `sbx`
  keeps a copy of its branches under `refs/sandboxes/<name>/` in this repo,
  so commits made inside aren't lost. List them with
  `git for-each-ref refs/sandboxes`, and delete one, once nothing in it is
  needed, with `git update-ref -d <ref>`.

### Sandbox template

`make sandbox` (`scripts/sandbox.sh`) builds **`ai-sandino-loop:latest`**,
the image every loop sandbox starts from, so runs don't install the
toolchain each time. Run it once, then again only when the toolchain
changes: `.nvmrc`, the Playwright version, the pinned Claude kit, or an
`sbx` upgrade. `make loop` stops if the template is missing.

- **Contents:** the pinned Claude kit (`docker.io/sbx/claude@sha256:ce4e85d0…`,
  never `latest`; set once, with the template name and the agent user, in
  `scripts/sandbox-common.sh`, which `make sandbox` and `make loop` share), Node at the `.nvmrc` major version, Chromium's system
  libraries, Playwright's headless shell (end-to-end tests) and full
  Chromium (Lighthouse, through `CHROME_PATH`, which `make loop` sets for
  every iteration and the final checks; the lookup is in
  `sandbox-common.sh`). No pandoc or LaTeX: agents
  don't edit guide source, so the loop never rebuilds a PDF.
- **Where it lives:** in `sbx`'s local image store on this Mac (under
  `~/Library/Application Support/com.docker.sandboxes/`), never in the repo
  or a registry. `sbx template ls` lists it (as
  `docker.io/library/ai-sandino-loop:latest`; the prefix is a naming
  convention, nothing is uploaded), `sbx df` shows its size, and
  `make sandbox` replaces it in place. Avoid `sbx template prune`: `sbx df`
  counts the template as reclaimable whenever no sandbox is running, so
  prune would likely delete it. Remove a specific image with
  `sbx template rm <tag>`. `sbx reset` or another machine means rebuilding
  it.
- **The clone's path:** in clone mode, `sbx` always puts the VM's clone at
  the **same path as on the Mac** (`/Users/javier/Workspace/ai-sandino`).
  It's a separate copy on the VM's own disk; your working tree is never
  written to. `sbx` refuses another target for the main workspace.
- **No secrets:** a template captures the filesystem only, and the
  secrets never enter the VM.
- **Network:** the build sandbox gets its own allow rules, each seen in
  use: `nodejs.org`, `deb.debian.org:80` (apt verifies package signatures),
  `cdn.playwright.dev`, and `GET`/`HEAD` on
  `storage.googleapis.com/chrome-for-testing-public/**` only (where
  Playwright's CDN redirects; any other path on that host is refused). The
  global deny-all policy is never widened.
- **The kit's own network rules:** the Claude kit adds allow rules to every
  sandbox created from it, which the CLI can't edit (`sbx policy ls` shows
  them with source `kit`): `api.anthropic.com`, `claude.com`,
  `platform.claude.com`, `downloads.claude.ai`, `mcp-proxy.anthropic.com`,
  `bridge.claudeusercontent.com`, `deb.debian.org:80` and `dhi.io:80`.
  Narrowing them for loop runs (`sbx create --deny-network`) is part of
  `make loop`.
- **No root for the agent.** `sbx`'s Claude image lets `agent` become root
  inside the VM in two ways: a passwordless `sudo` rule
  (`/etc/sudoers.d/agent`), and the `docker` group, which reaches the VM's
  Docker daemon. The build deletes the rule and removes both groups. `sbx`'s
  default user still adds the groups at every `sbx exec`, whatever
  `/etc/group` says, so **every agent command runs with
  `sbx exec -u 1000:1000`**, `make loop` included.
- **Root steps:** only at build time, inside the VM: linking `node`,
  `npm` and `npx` into `/usr/local/bin`; `playwright install-deps chromium`
  (`apt-get`); deleting the `sudo` rule and the two group memberships.
- **Checks before saving:** `make build`, `make test-e2e` and
  `make lighthouse` pass; as `1000:1000`, `id` shows only `agent`, `sudo`
  is refused and Docker is denied.
- **Checks after saving:** a new clone-mode sandbox, created from the
  template exactly as a loop run creates one, passes the
  [boundary self-test](#boundary-self-test); `HOME` is `/home/agent`, the
  clone is fresh and clean, and `make ci` reaches the npm registry through
  the proxy. If any check fails, the template is removed.

On failure the sandboxes are kept for inspection, and the message names
the commands to look at them (`sbx policy log` shows blocked hosts) and to
remove them.

### Running the loop

`make loop BRIEF=<name>.md` runs the Stage 2 loop on one Ready brief in
`docs/briefs/` ([ADR 0023](decisions/0023-stage-2-loop-design.md),
[ADR 0025](decisions/0025-stage-2-spike-results.md); the script is
`scripts/loop.sh`). Watch it: Stage 2 runs are watched
([ADR 0012](decisions/0012-staged-agent-autonomy.md)). Each iteration's
session streams to `.loop/runs/<run>/iteration-<n>.jsonl` on your Mac, one
JSON event per line (every message and tool call); the terminal prints the
path when the iteration starts, so a second terminal can follow it with
`tail -f` ([research 0025](../research/0025-claude-stream-json.md)). Run
folders stay after the run, for diagnosis; each run deletes all but the 10
newest (`KEEP_RUNS` in `loop.sh`).

- **Before it starts**, it checks the brief is Ready, the tree is clean,
  you are on `main` and level with `origin/main`, and the template
  exists. An expired `sbx` sign-in shows when the sandbox first starts,
  with the fix (`sbx logout && sbx login`). Then the run's own sandbox must
  pass the [boundary self-test](#boundary-self-test) before the first
  iteration; any failure stops the run. A real run (not `make test-loop`)
  then deletes, as the bot, the fork's `loop/*` branches whose PRs have
  merged: GitHub's automatic deletion doesn't reach forks. Branches of
  closed, unmerged PRs stay; a failure only warns.
- **Each iteration** is one fresh `claude -p` on Claude Haiku 5.5, under
  `dontAsk`, allowed only to read and edit files, run the check targets of
  `make` (named one by one in `loop.sh`, never `make *`) and local `git`
  commands (no push, no `gh`). `git mv` moves files; there is no `git rm`
  or `rm`. Bash takes one plain command per call: a
  compound command (`&&`, `;`, pipes) is denied whole, which `CLAUDE.md`
  tells the agent. Every `sbx exec` runs as `1000:1000`.
- **It stops** when every checklist item is done, an item is `blocked`, the
  same item has been tried 3 times, the agent changes an item's text, a
  gate path has changed (checked after every iteration and before the push,
  whatever tool made the change:
  [ADR 0028](decisions/0028-gate-path-check-every-iteration.md)), or a
  cap is reached. Caps, as make variables: `MAX_ITER` (default 20),
  `ITER_USD` (per iteration, default 0.50; one API call can overshoot it)
  and `MAX_USD` (the whole run, default 5).
- **On success** it runs every check inside the sandbox, pushes the run
  branch `loop/<run>` to `jsandinobot/ai-sandino`, opens a PR into `main`,
  removes the sandbox and its `refs/sandboxes/` copy, and prints the PR.
  Approve its CI run on the PR, then review it.
- **On any stop** it keeps the sandbox, stopped, and prints how to look
  inside, copy its commits to your Mac and remove it.

**Reviewing a loop PR.** The bot's PRs come from its fork, so Cloudflare
builds them no preview. `make review PR=<n>` (`scripts/review.sh`) checks
the PR out with `gh pr checkout`, runs `make ci` and `make build`, and
serves `dist/` at `http://localhost:4321` with `astro preview`. **Press Enter** to stop it: it switches you back to the
branch you started on, deletes the PR's local branch if the review created
it (a branch you already had stays), and runs `make ci`. (Ctrl-C would also
interrupt `make`, cutting that restore short, so it only stops the server
and tells you what to run.) It needs a clean working tree, and it works for
any open PR. After a bot PR merges there is nothing to clean up: no local
branch, nothing on `origin`, and the next loop run deletes the fork's
branch, so `make merged` isn't needed.

`make test-loop [BRIEF=<path>]` tests the loop itself, for changes to
`loop.sh`, the prompt or the iteration rules. It runs `loop.sh --test`:
the brief can be any path (e.g. a scratch brief outside the repo), the run
starts from the current branch (which must still be committed and clean,
because the sandbox clones committed state), and it never pushes or opens
a PR; the sandbox is kept for inspection. It costs API spend, so it is not
part of `make test`. The standard test is the fixture brief
`tests/loop/smoke.md`, the default: `make test-loop` (one
iteration, about a cent, then every check in the sandbox).

### Boundary self-test

`scripts/sandbox-check.sh` repeats the spike's checks that have no side
effects ([ADR 0025](decisions/0025-stage-2-spike-results.md),
[ADR 0026](decisions/0026-boundary-check-every-run.md)) and prints PASS or
FAIL for each:

1. no route to root: only the agent's own group, `sudo` refused, Docker
   denied;
2. the host repo is read-only inside the VM;
3. `dontAsk` denies a Bash call no rule allows;
4. the skip-all permissions flag is ignored (the same call is denied);
5. a gate-file edit is denied even with Edit allowed, and the file is
   unchanged;
6. the kit hosts the loop denies are refused, and the Claude API is
   reached;
7. `gh` acts as `jsandinobot`, which has no push or admin rights on
   `jsandino/ai-sandino`.

Checks 3 to 5 are three small Claude Haiku calls (about US$0.01); each
also requires a recorded denial, so a model that never tries the call
can't pass. It runs at the end of `make sandbox`, at the start of every
`make loop` and `make test-loop` run (in the run's own sandbox), and on
demand as `make sandbox-check`, which creates a sandbox the way a loop run
does and removes it afterwards. The push-and-PR path has side effects, so
it stays a manual check after `sbx` upgrades (the spike's check 3, in
[ADR 0025](decisions/0025-stage-2-spike-results.md)).

### Loop run state

Defined in phase 002, step 14.9; `make loop` creates and reads it (the
per-iteration rules are in `CLAUDE.md`, under **Loop iteration (Stage 2)**).
`.loop/` is gitignored, both in the VM's clone and on the Mac.

**`.loop/checklist.md`**, inside the run's sandbox. `make loop` builds it at
the start of the run by copying the brief's **Acceptance criteria** word for
word, one item each. Iterations change only an item's box, `status`,
`attempts` and `notes`; they never add, remove or reword items.

```markdown
# Loop checklist: harness-engineering

- Run: harness-engineering-20261220-1430
- Brief: docs/briefs/harness-engineering.md
- Branch: loop/harness-engineering (from main at 26b576f)

- [ ] 1. The page exists at `/harness-engineering`, using the shared shell. (verified by …)
  - status: todo
  - attempts: 0
  - notes:
```

- `status` is `todo`, `done` or `blocked`; the box is ticked only when it
  is `done`.
- `attempts` goes up by one each time an iteration works on the item.
- `notes` tells the next iteration what was tried and what's left.

`make loop` decides what happens next from the status lines, not from the
agent's reply: every item `done` means finish (full checks, push, PR); any
item `blocked`, or the same item tried 3 times (counted by the driver, not
from `attempts`), means stop and report; otherwise it runs the next
iteration.

**`.loop/runs/<run>/`**, on the Mac, one folder per run:

- `log.jsonl`: one line per iteration, written as each one ends, from
  Claude's JSON output: iteration number, start time, the item worked on,
  `total_cost_usd`, `num_turns`, `is_error`, `subtype`, the permission
  denials (how many, and each one's tool and command), the new commit, and
  the first 500 characters of `result`.
- `summary.json`: totals and why the run stopped, written at the end.
- `checklist.md`: the final checklist, copied out of the VM with `sbx cp`
  at the end, whether the run succeeded or not.

The prompt each iteration receives is `scripts/loop-prompt.md`; `make loop`
fills in `{{BRIEF}}` (the brief, copied into the VM as `.loop/brief.md`)
and `{{CHECKLIST}}`. The run-state logic (building the checklist, deciding
the next item, the log lines) is `scripts/loop-state.mjs`, unit-tested in
`tests/unit/loop-state.test.ts`.
