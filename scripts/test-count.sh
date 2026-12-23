#!/usr/bin/env bash
#
# test-count.sh — print how many it( and test( calls the test files in
# tests/ contain. scripts/loop.sh counts at the start and end of a run and
# halts if the count dropped (docs/README.md, briefs). A test generated in a
# loop counts once, so this is lower than what Vitest and Playwright report;
# that's fine, since both counts use the same mechanism.

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

grep -rhE --include='*.test.*' --include='*.spec.*' \
  '^[[:space:]]*(it|test)(\.(only|skip|fixme|fail))?\(' tests/unit tests/e2e \
  | wc -l | tr -d ' '
