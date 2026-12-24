#!/bin/bash
# Photograph a model: bash tools/blender/studio.sh <name> <pack> '[camera x,y,z,target x,y,z];[...]' '<json list of objects>'
export GTA_URL=${GTA_URL:-http://127.0.0.1:5180/}
mkdir -p shots/models; f=shots/models/_$1.json; echo "$4" > $f
./dev.cmd node scripts/models.mjs show $f "$3" $1 $2 2>&1 | grep -iE "error|fail" | head -3
