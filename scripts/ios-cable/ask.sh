#!/bin/bash
# ask.sh '<json request>' [picture-name] — sends one request to the cable copy on the plugged-in iPhone, waits up to
# 15 s for its answer, prints it, and fetches the JS result and/or picture (picture-name.png + picture-name-s.png).
# Requests (answered only while the app is on screen): {"shot":true} {"js":"<expression>"} {"reload":true}
# {"log":<KB>}, each with optional "wait" seconds before the picture. The JS must return a plain value, not a Promise.
. "$(dirname "$0")/common.sh"
D=$CABLE_DIR; ID=$RANDOM
echo "$1" | sed "s/^{/{\"id\":$ID,/" > "$D/req.json"
afc put "$D/req.json" /Documents/Logs/dev-request.json
for i in $(seq 1 15); do
  sleep 1; rm -f "$D/done.json"
  AFC_TIMEOUT=10 afc get /Documents/Logs/dev-done.json "$D/done.json"
  grep -q "\"id\":$ID" "$D/done.json" 2>/dev/null && break
done
cat "$D/done.json" 2>/dev/null; echo
if grep -q '"js"' "$D/done.json" 2>/dev/null; then
  rm -f "$D/result.txt"; AFC_TIMEOUT=10 afc get /Documents/Logs/dev-result.txt "$D/result.txt"
  echo "result: $(head -c 1500 "$D/result.txt")"
fi
if grep -q '"shot"' "$D/done.json" 2>/dev/null; then
  N=${2:-screen}; rm -f "$D/$N.png"; AFC_TIMEOUT=30 afc get /Documents/Logs/dev-screen.png "$D/$N.png"
  python3 -c "
from PIL import Image; im=Image.open('$D/$N.png'); im.thumbnail((620,1400)); im.save('$D/$N-s.png'); print('$D/$N-s.png')"
fi
