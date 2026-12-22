# 0028 — Stop a loop run when any iteration changes a gate path

- **Status:** Accepted
- **Date:** 2026-12-22

---

## Context

In a Stage 2 run, gate files (`.github/`, `.claude/`, `lefthook.yml`,
`lighthouserc.json`, `tools/`, `vitest.config.ts`, `playwright.config.ts`)
are protected by the project's permission rules: under `dontAsk`, the `ask`
rules on gate files deny the file-editing tools
([ADR 0023](0023-stage-2-loop-design.md), proved by the boundary self-test,
[ADR 0026](0026-boundary-check-every-run.md)). Those rules match a tool's
file path as text.

Iterations may now run `git mv` so that a brief can move files. `git mv` is
a Bash command, which the gate rules don't cover: `git mv -f <file> <gate>`
replaces a gate file with content the agent wrote elsewhere, and
`git mv <gate> <elsewhere>` removes one from its place. A file moved to an
ignored path (such as `.claude/settings.local.json`) doesn't show in a
plain `git diff` at all.

The bot still can't merge, and every bot PR is reviewed, so nothing escapes.
But each iteration is a fresh `claude -p` that reads the clone's
`.claude/` settings: one iteration could widen what every later iteration
may do, so the rest of the run would no longer be bound by the guard rails
ADR 0023 relies on.

## Decision

After every iteration, and again after the final checks (before the push,
and in test runs too), `loop.sh` lists
every path in the clone that differs from the run's base: tracked changes
(committed or not, renames split into the old and the new path) and
untracked files under the gate paths, ignored ones included. If any is a
gate path, the run halts before another iteration starts and nothing is
pushed. The gate list and the matching live in `scripts/loop-state.mjs`,
covered by unit tests.

The check looks at the result, not at the command, so it holds whatever
tool made the change.

## Alternatives considered

- **Deny rules per gate path for `git mv`** (`Bash(git mv *lefthook.yml*)`
  and so on): text matching misses path variants (`./lefthook.yml`,
  quoting, `tools//x`), needs a rule per path and per command, and is itself
  a gate-file edit.
- **Check only before the push:** stops a bad PR, but lets later iterations
  run with settings an earlier one changed.
- **Drop `git mv`:** closes the gap, but leaves the loop unable to do any
  refactor.

## Consequences

- **Positive:** a gate path changed by any means stops the run at the next
  iteration boundary; the guarantee no longer depends on the tool list.
- **Negative:** the gate list now lives in `loop-state.mjs` as well as in
  `CLAUDE.md` and `.claude/settings.json`; the three must be kept in step.
- **Neutral:** within one iteration, a changed gate file can still be used
  until that iteration ends; the VM bounds what it can reach, as before.

## References

- [ADR 0022](0022-guard-rails-and-isolation-by-mode.md),
  [ADR 0023](0023-stage-2-loop-design.md)
- [`development.md`](../development.md#running-the-loop)
