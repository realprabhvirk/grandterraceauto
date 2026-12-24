#!/bin/bash
# Commit everything, push to main, refresh the backup: bash tools/dev/ship.sh "message"
git add -A && git commit -qm "$1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>" && git push -q origin main 2>&1 | tail -2; git log --oneline -1; git status -sb | head -1; bash tools/dev/backup.sh
