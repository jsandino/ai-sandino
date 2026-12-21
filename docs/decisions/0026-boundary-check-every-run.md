# 0026 — Check the sandbox boundary on every loop run, instead of a version stamp

- **Status:** Accepted
- **Date:** 2026-12-21
- **Supersedes:** 0025-stage-2-spike-results (the version stamp only)

---

## Context

[ADR 0025](0025-stage-2-spike-results.md) added a boundary self-test,
`make sandbox-check`, that repeats the spike's checks with no side
effects. It runs when the template is built and at the start of every
`make loop` run, in that run's own sandbox. ADR 0025 also had it record the
`sbx` and Claude Code versions it passed against, so that `make loop` would
refuse to start after an upgrade until the check passed again.

Once every run checks its own sandbox before the agent starts, the stamp
protects nothing extra: an `sbx` upgrade, a new kit or a rebuilt template
is caught by that run's own check. The stamp would still add a state file,
comparison logic and a separate "please re-check" step.

## Decision

Drop the version stamp. The boundary self-test (`scripts/sandbox-check.sh`)
runs:

- at the end of `make sandbox`, in the sandbox built from the new
  template, which is removed if any check fails;
- at the start of every `make loop` and `make test-loop` run, in the run's
  own sandbox, before the first iteration; any failure stops the run;
- on demand, as `make sandbox-check`, in a sandbox created the way a loop
  run creates one.

Everything else in ADR 0025 stands.

## Alternatives considered

- **Keep the stamp alongside the per-run check:** two mechanisms for one
  guarantee, and the weaker one adds the state to maintain.
- **Keep the stamp instead of the per-run check:** cheaper by about a cent
  and a minute per run, but it trusts a check made in another sandbox,
  possibly weeks earlier.

## Consequences

- **Positive:** every run proves its own boundary; no state file or
  version comparison.
- **Negative:** each run spends about US$0.01 and a minute or two before
  the first iteration.
- **Neutral:** `make sandbox-check` stays available for checking by hand,
  for example after an `sbx` upgrade.

## References

[ADR 0025](0025-stage-2-spike-results.md),
[ADR 0023](0023-stage-2-loop-design.md).
