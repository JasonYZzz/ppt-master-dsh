#!/usr/bin/env bash
# ppt-master-dsh regression gate.
#
#   tools/regression.sh
#
# Every stage runs; the summary at the end decides the exit status.
#
# Environment:
#   PYTHON                      interpreter with the skill's requirements (default python3)
#   PPT_MASTER_DSH_TEST_PYTHON   enables the Node <-> Python contract test
#   CARDS_TEST=1                enables the browser regression of the cards
#                               (needs that interpreter to have Playwright and Chrome)
#   PLUGIN=0                    skip the plugin build and tests
#   PATTERN                     unittest discovery pattern (default test_*.py)
#   KNOWN_FAILURES=<file>       test ids that already fail on this machine, one per
#                               line; the skill-test stage then fails only on a
#                               failure that is not listed
#
# Some upstream tests need external tools (ffprobe for narration export,
# LibreOffice for conversion). On a machine without them those tests fail on an
# untouched checkout too; record their ids in a KNOWN_FAILURES file instead of
# letting them hide a real regression.
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [ -z "${PYTHON:-}" ] && [ -x "$ROOT/.venv/bin/python" ]; then
  PYTHON="$ROOT/.venv/bin/python"
fi
PYTHON="${PYTHON:-python3}"
export PPT_MASTER_DSH_TEST_PYTHON="${PPT_MASTER_DSH_TEST_PYTHON:-$PYTHON}"
PATTERN="${PATTERN:-test_*.py}"
STATUS=0

# macOS's /var is a symlink to /private/var and several upstream tests compare
# paths, so tests run under a resolved temporary directory.
TEST_TMP_ROOT="$("$PYTHON" -c 'import os, tempfile; print(os.path.realpath(tempfile.gettempdir()))')"
export TMPDIR="$(mktemp -d "$TEST_TMP_ROOT/ppt-master-dsh-tests.XXXXXX")"
trap 'rm -rf "$TMPDIR"' EXIT
LOG="$TMPDIR/unittest.log"

echo "== integrity gate"
if "$PYTHON" -B "$ROOT/scripts/attribution_guard.py"; then
  echo "ok    integrity gate"
else
  echo "FAIL  integrity gate"
  STATUS=1
fi

echo "== skill tests ($PATTERN)"
(cd "$ROOT/scripts" && "$PYTHON" -B -m unittest discover -s tests -t tests -p "$PATTERN") >"$LOG" 2>&1
UNIT=$?
grep -E "^(Ran [0-9]+ tests|OK|FAILED)" "$LOG" | tail -2
if [ "$UNIT" -eq 0 ]; then
  echo "ok    skill tests"
elif [ -n "${KNOWN_FAILURES:-}" ]; then
  grep -E "^(FAIL|ERROR): " "$LOG" | sed -E 's/ \(.*$//' | sort -u >"$TMPDIR/failed"
  NEW="$(comm -23 "$TMPDIR/failed" <(sort -u "$KNOWN_FAILURES"))"
  if [ -n "$NEW" ]; then
    echo "FAIL  skill tests: failures not listed in $KNOWN_FAILURES:"
    echo "$NEW"
    STATUS=1
  else
    echo "ok    skill tests ($(wc -l <"$TMPDIR/failed" | tr -d ' ') known failures ignored)"
  fi
else
  grep -E "^(FAIL|ERROR): " "$LOG" | sed -E 's/ \(.*$//' | sort -u
  echo "FAIL  skill tests (log: $LOG)"
  STATUS=1
fi

if [ "${PLUGIN:-1}" != "0" ]; then
  if [ -d "$ROOT/host/dsh/node_modules" ]; then
    echo "== plugin build and tests"
    if (cd "$ROOT/host/dsh" && node build.mjs && npm test >"$TMPDIR/node.log" 2>&1); then
      grep -E "^ℹ (tests|pass|fail|skipped)" "$TMPDIR/node.log"
      echo "ok    plugin build and tests"
    else
      grep -E "^(✖|ℹ (tests|pass|fail))" "$TMPDIR/node.log"
      echo "FAIL  plugin build and tests (log: $TMPDIR/node.log)"
      STATUS=1
    fi
    if [ "${CARDS_TEST:-0}" = "1" ] && [ -n "${PPT_MASTER_DSH_TEST_PYTHON:-}" ]; then
      echo "== card browser regression"
      if (cd "$ROOT/host/dsh" && "$PPT_MASTER_DSH_TEST_PYTHON" -B test/client/cards_test.py); then
        echo "ok    card browser regression"
      else
        echo "FAIL  card browser regression"
        STATUS=1
      fi
    fi
  else
    echo "FAIL  plugin dependencies missing; run npm ci in host/dsh, or set PLUGIN=0 for skill-only tests"
    STATUS=1
  fi
fi

if [ "$STATUS" -eq 0 ]; then
  echo "== regression gate passed"
else
  echo "== regression gate FAILED"
fi
exit "$STATUS"
