#!/usr/bin/env bash
# db-ppt-master regression gate.
#
#   tools/regression.sh
#
# Environment:
#   PYTHON                      interpreter with the skill's requirements (default python3)
#   DB_PPT_MASTER_TEST_PYTHON   enables the Node <-> Python contract test
#   CARDS_TEST=1                enables the browser regression of the cards
#                               (needs that interpreter to have Playwright and Chrome)
#   PLUGIN=0                    skip the plugin build and tests
#   PATTERN                     unittest discovery pattern (default test_*.py)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PYTHON="${PYTHON:-python3}"
PATTERN="${PATTERN:-test_*.py}"

echo "== integrity gate"
"$PYTHON" -B "$ROOT/scripts/attribution_guard.py"

# Several upstream tests compare paths; macOS's /var is a symlink to
# /private/var, so tests run under a resolved temporary directory.
TEST_TMP_ROOT="$("$PYTHON" -c 'import os, tempfile; print(os.path.realpath(tempfile.gettempdir()))')"
export TMPDIR="$(mktemp -d "$TEST_TMP_ROOT/db-ppt-master-tests.XXXXXX")"
trap 'rm -rf "$TMPDIR"' EXIT

echo "== skill tests ($PATTERN)"
(cd "$ROOT/scripts" && "$PYTHON" -B -m unittest discover -s tests -t tests -p "$PATTERN")

if [ "${PLUGIN:-1}" != "0" ]; then
  if [ -d "$ROOT/host/dsh/node_modules" ]; then
    echo "== plugin build and tests"
    (cd "$ROOT/host/dsh" && node build.mjs && node --test test/*.test.mjs)
    if [ "${CARDS_TEST:-0}" = "1" ] && [ -n "${DB_PPT_MASTER_TEST_PYTHON:-}" ]; then
      echo "== card browser regression"
      (cd "$ROOT/host/dsh" && "$DB_PPT_MASTER_TEST_PYTHON" -B test/client/cards_test.py)
    fi
  else
    echo "== plugin skipped (host/dsh/node_modules is missing; run npm install there)"
  fi
fi

echo "== regression gate passed"
