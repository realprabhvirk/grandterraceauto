#!/bin/bash
# Run test commands one after another on the frozen copy (tools/dev/snap.sh): bash tools/dev/queue.sh "worldtest farmstatic" "phase2test" ...
export GTA_URL=${GTA_URL:-http://127.0.0.1:5190/}
for q in "$@"; do set -- $q; s=$1; shift; t=$SECONDS; r=$(timeout ${LIMIT:-900} ./dev.cmd node scripts/$s.mjs "$@" 2>&1); c=$?
echo "== $q: exit $c, $((SECONDS-t)) s"; if [ $c = 0 ]; then echo "$r" | grep -iE "^PASS|passed|FAIL" | tail -3 | cut -c1-260; else echo "$r" | grep -E "FAIL|✘" | head -6 | cut -c1-500; echo "$r" | grep -v '^$' | grep -vE "^\s+at |^\s*[✓✔]|^  ok" | tail -12 | cut -c1-700; fi; done
