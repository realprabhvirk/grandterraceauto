#!/bin/bash
# Build one asset pack: bash tools/blender/pack.sh <pack> [model name starts...]  (names build only those, into the _test pack)
"/c/Program Files/Blender Foundation/Blender 5.1/blender.exe" -b --factory-startup --python tools/blender/$1.py -- "${@:2}" 2>&1 | grep -iE "error|tris|Trace|line |MB|CHECK" | head -120
