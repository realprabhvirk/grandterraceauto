#!/bin/bash
# Freeze the game, serve the frozen copy fresh, run tests on it one after another, stop the server:
#   bash tools/dev/test.sh "<folder for the copy>" "worldtest farmstatic" "phase2test" ...
# (A server must never outlive its copy: it caches both the code and the list of asset files.)
D="$1"; shift; bash tools/dev/snap.sh "$D"
.tools/node/node.exe node_modules/vite/bin/vite.js --config "$D/vite.snap.mjs" > "$D/vite.log" 2>&1 & S=$!
trap 'kill $S 2>/dev/null' EXIT
for i in $(seq 40); do curl -s -o /dev/null http://127.0.0.1:5190/ && break; sleep 0.5; done
GTA_URL=http://127.0.0.1:5190/ bash tools/dev/queue.sh "$@"
