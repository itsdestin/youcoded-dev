#!/bin/bash
# realshot.sh <file.png> — a true screen capture of the iPhone (shows blur, which the app's own picture does not),
# taken ONLY after YouCoded answers a request, i.e. only while YouCoded is the app on screen.
# WHY the check (2026-12-12): a capture taken while the owner used another app caught that app. Never capture blind.
. "$(dirname "$0")/common.sh"
OUT=${1:?usage: realshot.sh <file.png>}
bash "$(dirname "$0")/ask.sh" '{"js":"document.visibilityState"}' >/dev/null || { echo "skipped: YouCoded is not on screen"; exit 3; }
"$PMD3" developer dvt screenshot "$OUT" >/dev/null 2>&1 && echo "$OUT"
