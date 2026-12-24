# Phase 004 — Harness clean-up

- **Status:** Done
- **Dates:** 2026-12-23 → 2026-12-24

---

## Goal

Pay down the harness debt that phase 002's Stage 2 runs exposed, before
the transformer pages (phase 005) add their files: brief conventions the
loop depends on, rough edges in the loop and review tooling, a path alias
for imports, and the dependency audit. Each step is a small PR.

The items come from phase 002's follow-ups, which moved here when that
phase closed.

## Steps

| # | Step | Brief | Mode | Status |
|---|---|---|---|---|
| 1 | When an ADR stops being editable: an ADR can be corrected while the PR that adds it is open; once merged, supersede it. Say so in `docs/decisions/README.md` | — | gated | Done |
| 2 | Brief conventions the loop depends on: prose under *Acceptance criteria* ends the list (the parser should skip it, or name the cause instead of "THE BRIEF HAS NO ACCEPTANCE CRITERIA"); a test count written into a brief breaks when tests are added before the run (briefs state no count; the loop halts a run that ends with fewer tests than it started with) | — | gated | Done |
| 3 | The loop PR's review hint says `make review PR=<this PR>`: give it the real number once the PR exists | — | gated | Done |
| 4 | Loop branches on the bot's fork aren't deleted when their PR merges (GitHub's automatic deletion doesn't reach forks): delete the fork's merged `loop/*` branches at the start of each run, as the bot | — | gated | Done |
| 5 | `make merged` for bot PRs: it looks the PR up by branch name, which finds nothing for a branch on the fork. Instead of accepting `PR=<n>`, `make review` deletes the branch it checked out, so a merged bot PR leaves nothing to clean up | — | gated | Done |
| 6 | Watching a run: document how to follow an iteration while it works (checklist, git log, the session transcript), and consider `--output-format stream-json` so the terminal shows each tool call. Done as a transcript file per iteration, followed with `tail -f`; the last 10 runs are kept | — | gated | Done |
| 7 | `npm audit` reports 48 findings in the dependency tree (seen in the sandbox build): triage them, fix what matters, record the rest | — | gated | Done |
| 8 | Path alias for imports (`@/…` in place of `../../`): research how Astro, Vite, Vitest and Playwright read tsconfig `paths`, an ADR, and a Ready brief | [path-alias.md](../briefs/path-alias.md) | gated | Done |
| 9 | Stage 2: `make loop` on the path-alias brief | [path-alias.md](../briefs/path-alias.md) | loop | Done |

## Exit criterion

Every step is Done.
