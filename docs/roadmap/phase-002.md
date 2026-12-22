# Phase 002 — Autonomy foundations and Site v1

- **Status:** Current
- **Dates:** 2026-10-14 →

---

## Goal

Make the agent able to implement a brief on its own (Stage 1 of
[ADR 0012](../decisions/0012-staged-agent-autonomy.md)), and use those runs
to build the first version of the site: the shared shell, the landing page
and the Harness Engineering page. Along the way, make the PDF pipeline build
any guide ([ADR 0016](../decisions/0016-guide-format-and-generic-pdf-pipeline.md)),
so the next guides can be imported from their PDFs.

## Steps

| # | Step | Brief | Mode | Status |
|---|---|---|---|---|
| 1 | Staged autonomy: ADR 0012, the CLAUDE.md Approvals section (`<<loop>>`), this roadmap | — | gated | Done |
| 2 | Header formatting: one field per line (bullets) in every ADR, research summary, phase file and brief, and in both templates; allow formatting-only fixes to ADRs and research | — | gated | Done |
| 3 | Test layers: Vitest and Playwright (with axe), `make` targets, hooks and CI; one smoke test each | — | gated | Done |
| 4 | Brief readiness: the rule (no open questions; every criterion maps to a check or "human review"); settle the shell brief's open questions | [shell](../briefs/shell.md) | gated | Done |
| 5 | Stage 1 trial: `<<loop>> shell.md` | [shell](../briefs/shell.md) | loop | Done |
| 6 | Tune the harness from the shell run | — | gated | Done |
| 7 | Stage 1: `<<loop>> landing.md` (settle its open questions first) | [landing](../briefs/landing.md) | loop | Done |
| 8 | Guide format: ADR 0016, the pipeline brief, the PDF hook triggered by any guide | [pdf-pipeline](../briefs/pdf-pipeline.md) | gated | Done |
| 9 | Stage 1: `<<loop>> pdf-pipeline.md` (guide structure; harness PDF unchanged apart from its contents page) | [pdf-pipeline](../briefs/pdf-pipeline.md) | loop | Done |
| 10 | Guide content conventions: the `::: spread` block, diagram colour names and their print palette, the check against raw LaTeX and hard-coded colours; migrate the harness guide's heuristics page and diagrams | — | gated | Done |
| 11 | Import the first guide from its PDF: moved to its own phase on `feat/transformers-guide` ([ADR 0017](../decisions/0017-parallel-phases.md)) | — | — | Moved |
| 12 | Stage 1: `<<loop>> harness-engineering.md` | [harness-engineering](../briefs/harness-engineering.md) | loop | Done |
| 13 | Enforce the Never list in gated sessions ([ADR 0022](../decisions/0022-guard-rails-and-isolation-by-mode.md)): deny rules, and ask rules on gate files, in `.claude/settings.json`; `CLAUDE.md` points to them | — | gated | Done |
| 14 | The Stage 2 loop: a Docker Sandbox and a GitHub bot account that opens PRs but can't merge ([ADR 0022](../decisions/0022-guard-rails-and-isolation-by-mode.md)), a loop-iteration subsection in `CLAUDE.md`, run state (`checklist.md` and the run log, gitignored), `scripts/loop.sh` + `make loop` with iteration and spend caps, documented in `development.md` | — | gated | Done |
| 15 | First Stage 2 run, watched (only once Stage 1's exit criterion is met): move the harness source into per-topic folders ([ADR 0027](../decisions/0027-per-topic-source-folders.md)) | [src-topic-folders](../briefs/src-topic-folders.md) | loop | Next |

### Step 14 substeps

Each substep ends in a commit. **Javier** marks the ones Javier performs by
hand (GitHub settings, accounts, secrets), guided one action at a time.

| # | Substep | Who | Status |
|---|---|---|---|
| 14.1 | Branch `feat/stage-2-loop`; this substep list | agent | Done |
| 14.2 | Research: bot token type for a personal repo; blocking bot merges on a personal repo; `sbx` headless `-p`, permission-mode override and project settings; unattended Claude auth; `sbx` versus Podman and Colima; who maintains `sbx`, its licence and support terms | agent (`researcher`) | Done |
| 14.3 | ADR 0023, the Stage 2 loop design: bot identity and token, merge block, clone mode, coexistence with `.claude/settings.json`, Claude auth, caps, run state; Podman or Colima as the fallback | agent, Javier reviews | Done |
| 14.4 | Bot account ([ADR 0023](../decisions/0023-stage-2-loop-design.md)): create it, fork the repo, create a classic `public_repo` PAT; not a collaborator anywhere; documented in `development.md` | **Javier** | Done |
| 14.5 | Merge block: Actions set to require approval for all external contributors; `protect-main` unchanged; confirm the bot can't merge; documented | **Javier** | Done |
| 14.6 | `sbx` on the host: install, store the bot token and Claude credential with `sbx secret`, prune the network allowlist; documented | **Javier** | Done |
| 14.7 | Sandbox toolchain (Node, Chromium; no pandoc or LaTeX) as a template built by `make sandbox`; the agent has no route to root; `make ci` and the browser checks pass inside | agent, Javier runs `sbx` | Done |
| 14.8 | Spike: a headless clone-mode run pushes a throwaway branch and opens a PR as the bot, which can't merge; the sandbox cannot write to the host repo; results in [ADR 0025](../decisions/0025-stage-2-spike-results.md); branch and PR removed | Javier runs it, agent records | Done |
| 14.9 | Loop contract: loop-iteration subsection in `CLAUDE.md`, the prompt file, `checklist.md` and run-log formats (gitignored) | agent | Done |
| 14.10 | Driver: `scripts/loop.sh` and `make loop` with iteration and spend caps, per [ADR 0025](../decisions/0025-stage-2-spike-results.md); documented in `development.md` | agent | Done |
| 14.11 | `make sandbox-check`: the boundary self-test, run by `make sandbox` and at the start of every `make loop` run, in the run's own sandbox ([ADR 0026](../decisions/0026-boundary-check-every-run.md): no version stamp) | agent | Done |
| 14.12 | `make review PR=<n>`: check out a bot PR, build it and serve `dist/` locally (bot PRs get no Cloudflare preview) | agent | Done |
| 14.13 | Close, after this branch merges: from `main`, `make loop BRIEF=tests/loop/smoke.md` opens a real bot PR; review it with `make review PR=<n>`, then close it unmerged and delete its fork branch; step 14 Done; Current status moves to step 15 | agent, Javier reviews | Done |

### Follow-ups from step 14

Not blocking; each becomes a step or a small PR when it's worth doing.

- **Loop branches on the bot's fork** aren't deleted when their PR merges
  (GitHub's automatic deletion doesn't reach forks). `loop.sh` could
  delete the fork's merged `loop/*` branches at the start of each run, as
  the bot.
- **The loop PR's review hint** says `make review PR=<this PR>`: the
  number doesn't exist until the PR is created.
- **When an ADR stops being editable:** the rules say to supersede an
  accepted ADR, but not whether "accepted" means committed or merged.
  Proposed wording for `docs/decisions/README.md`: an ADR can still be
  corrected while the PR that adds it is open; once merged, supersede it.
- **Prose under a brief's Acceptance criteria** ends the list:
  `loop-state.mjs` stops at the first line that isn't a criterion, so a
  sentence before the first item gives an empty checklist, and `loop.sh`
  reports "THE BRIEF HAS NO ACCEPTANCE CRITERIA" rather than the cause.
  Skip prose in the parser, or say so in the brief rules.
- **`npm audit`** reports 48 findings in the dependency tree (seen in the
  sandbox build); not yet looked at.

## Exit criterion

Every step is Done, apart from step 11, which moved to its own phase: the
four briefs are Done, Stage 1's exit criterion is met (2–3 briefs landed
without serious rework), and the first watched Stage 2 run has completed.
