#!/bin/bash
# Refresh the rolling backup next to the project: bash tools/dev/backup.sh   (never touches "GTA 62 Copy 24 December")
D="$(dirname "$PWD")/GTA 62 Backup Latest"; mkdir -p "$D"
robocopy "$(cygpath -w "$PWD")" "$(cygpath -w "$D")" //MIR //XD node_modules shots dist __pycache__ .tools //XF "*.log" "_test.*" //NFL //NDL //NJH //NJS //NP > /dev/null; [ $? -lt 8 ] && echo "backup refreshed: $D"
