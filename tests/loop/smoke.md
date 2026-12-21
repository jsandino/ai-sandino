# Brief — Loop smoke test (fixture for `make test-loop`)

- **Status:** Ready

## Purpose

Exercise the Stage 2 loop end to end with one trivial, fully checkable
change, after any change to `scripts/loop.sh`, `scripts/loop-prompt.md` or
the iteration rules in `CLAUDE.md`:

```sh
make test-loop BRIEF=tests/loop/smoke.md
```

Not a real page. The change it asks for happens only inside the test run's
sandbox; `make test-loop` never pushes it.

## Acceptance criteria

- [ ] The file `docs/loop-smoke.txt` exists and contains exactly the line
      `loop smoke test`. → check: read the file back with the Read tool
