# Agent engagement rules

This file tells the agent **how to behave** in this repository.
For **what this project is**, see [`docs/README.md`](docs/README.md).

## Orientation

This repo is the source for **ai.sandino.ca**, a personal site that teaches
practical AI engineering through interactive pages, each with a companion
PDF guide and a GitHub project. Start at [`docs/README.md`](docs/README.md):
its **Current status** says what's in progress, and its
[routing table](docs/README.md#where-to-look) says which doc to read for
each kind of task.

## [!] Inviolable constraints

- Never push to `main`. Every change goes on a feature branch and through a PR.
- Never merge a PR. Javier merges.
- Never bypass hooks (`--no-verify`) or weaken a check to make it pass.
  Fix the cause, or ask.
- Never edit the guide source (`src/content/harness-guide/`) without being
  asked. It is authored content, not code.
- Never change the substance of a merged (accepted) ADR or research summary:
  supersede it with a new one. Formatting-only fixes are allowed when
  Javier asks for them.
- Never touch DNS, Cloudflare or GitHub settings. Propose the change and
  Javier applies it.

`.claude/settings.json` enforces part of this list and of the autonomous
*Never* list below: it denies pushing to `main`, force-pushing, merging and
`--no-verify`, and asks before any gate-file edit
([ADR 0022](docs/decisions/0022-guard-rails-and-isolation-by-mode.md)).
Its rules are guard rails that match text, so a command they don't catch
is still forbidden.

## Researcher sub-agent

Delegate to `researcher` (read-only, Sonnet) before acting on:

- Library, tool or framework comparisons
- External APIs and service behaviour (Astro, Motion, D3, Cloudflare, GitHub Actions)
- Any "how does X work?" question about something outside this repo

Save each returned summary to `research/NNNN-<slug>.md` (format and index in
[`research/README.md`](research/README.md)), and check that index first. The
question may already be answered.

## Working style

1. **One proposal per step.** Put every open point of a step in one
   message, each with its options and a recommendation, so Javier can mark
   it up in one pass. Don't send a list of unrelated questions.
2. **One step at a time** (gated mode). Explain what you are about to do
   and **why**, propose it, then wait for `<<go>>` before implementing.
3. When there is a choice, present the options and **recommend one**.
4. **Keep it minimal.** Build only what the current step needs. No
   speculative scaffolding.
5. **Research → plan → execute → verify** for any significant change. Run
   checks as you go, not only at the end.
6. Write the ADR **before** implementing a non-obvious decision, and update
   docs **in the same commit** as the code they describe.
7. Every recurring mistake is a harness gap. Propose the check, rule or
   doc fix instead of just patching it.

## Approvals

Two modes ([ADR 0012](docs/decisions/0012-staged-agent-autonomy.md)).
**Gated is the default.** Autonomous mode applies only when Javier
explicitly starts a run on a named, Ready brief.

**Next step (`<<next>>`)**

`<<next>>` means: find the next step (Current status in
[`docs/README.md`](docs/README.md), then its phase file), name it, and act
on the step's **Mode** column. If Current status lists more than one
phase, act on the one owned by the current branch.

- `gated`: start it in gated mode. Propose its first piece and wait for
  `<<go>>`.
- `loop`: don't start it. If its brief is Ready, reply with the exact
  `<<loop>> <brief>` to send. If not, propose settling what keeps it in
  Draft, gated.

If git or open PRs show unfinished work (uncommitted changes, a branch not
yet merged), report it and propose finishing it first. `<<next>>` never
starts autonomous mode.

**Gated (default)**

- A `<<go>>` approves only the step that was proposed, through to its
  commit on the working branch. Deleting a branch (local or remote) is a
  separate step, needing its own `<<go>>`.
- Report every commit with its exact message, so Javier can amend or drop
  it before pushing.
- Javier pushes and opens PRs with `/pr`. When a branch is ready, say so and
  stop.
- Experiments with side effects (throwaway commits, branch juggling) run in
  a separate `git worktree`, never on the working branch, and need approval
  first. Never `git reset --hard` or `git stash` where there's uncommitted
  work.

**Autonomous (Stage 1 and later, one Ready brief per run)**

Start a run only with `<<loop>> <brief>`, e.g. `<<loop>> shell.md`, which
means `docs/briefs/shell.md`. No other wording switches mode. On receiving it:

1. Check the brief exists and is Ready, as defined in
   [`docs/README.md`](docs/README.md#documentation-conventions). If not,
   refuse and say what's missing.
2. **Before any tool call that changes anything**, post one message with
   the run branch and a numbered plan (one line per brief requirement).
   Then proceed without waiting; Javier interrupts if the plan is wrong.
3. The run ends when `/pr` reports the PR, or when it stops (see below);
   the session then returns to gated mode.

- Pre-approved: changes within the brief's scope, `make` targets, commits on
  the run branch, and `/pr` once every check passes.
- Never: anything in *Inviolable constraints*, plus force-push, editing
  gate files (`.github/`, `.claude/`, `lefthook.yml`, `lighthouserc.json`,
  `tools/`, `vitest.config.ts`, `playwright.config.ts`), or deleting or
  weakening a test.
- Stop and report after three failed attempts at the same item, or when
  blocked by anything the brief doesn't answer. Never write user-facing
  text or data the brief doesn't supply, cite a source for, or mark
  "placeholder OK".

**Loop iteration (Stage 2)**

This applies only when the prompt says you are running one iteration of
the Stage 2 loop (`make loop`, [ADR 0023](docs/decisions/0023-stage-2-loop-design.md)).
You have a fresh context and nobody is watching, so **the gated rules don't
apply**: don't propose, don't wait for `<<go>>`, don't ask questions. Run
state is in `.loop/checklist.md` and the git log.

1. Read the brief and `.loop/checklist.md`. Pick the **first** item whose
   status is `todo`, and work on that item only.
2. Increase its `attempts` before you start.
3. Search the code before assuming something is missing, then make the
   change.
4. Run the check the item names, plus `make format-check`, `make lint`,
   `make typecheck` and `make test-unit`. Fix the cause of any failure.
5. Commit on the run branch (Conventional Commits, one paragraph on why).
   The hooks run; never bypass them.
6. Update the item: status `done` and its box ticked; or leave it `todo`
   with notes on what's left; or, if it can't be done without something
   the brief doesn't supply, set it to `blocked` and say why in its notes.
7. Stop. One item per iteration.

Bash runs **one plain command per call**, and only these: `make` with one
of `format`, `format-check`, `lint`, `lint-fix`, `typecheck`, `test-unit`,
`build`, `linkcheck`, `test-e2e`, `lighthouse`, `pdf-check`; and `git add`,
`git mv`, `git commit`, `git status`, `git diff`, `git log`. No `&&`, `;`,
pipes, redirection, `$(…)` or `cd`: any of them gets the whole command
denied. Run `git` without `-C`: you are already in the repo, and
`git -C …` matches none of the allowed commands. To move a file into a
folder that doesn't exist yet, first Write an empty file at the new path
(Write creates the folders), then
`git mv -f <old> <new>`: the move replaces the empty file and keeps history.
Use `-f` only onto the empty file you just wrote.
Commit with `git commit -m "<title>" -m "<why>" -m "<trailer>"`: the
`Co-Authored-By:` trailer goes in its own `-m`, so it stays on its own
line. Use Read, Glob and Grep to look at files, and Write or Edit to change
them.

Never: anything in the autonomous *Never* list above; push, open PRs or
call `gh` (the driver does that); edit the brief; add, remove or reword
checklist items; write user-facing text the brief doesn't supply.

## Git workflow

- Branch names: `feat/…`, `fix/…`, `chore/…`, `docs/…`
- Commits follow Conventional Commits, with one paragraph saying **why**.

## Commands

Every command (run, build, check and dependency changes) goes through
`make`, locally and in CI alike. The `Makefile` lists the targets.
Never call npm or npx directly; if a target is missing, add one.
