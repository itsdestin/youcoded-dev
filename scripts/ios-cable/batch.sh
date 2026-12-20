#!/bin/bash
# batch.sh <plan-file> <sheet-name> — taps through a list of screens and builds contact sheets of the pictures.
# Plan lines: "label prefix|picture-name". "@close" taps every visible "Close …" button; "@reload" reloads the page.
# A picture name starting with "L" also prints the controls on that screen (controls.js).
# Keep plans away from controls that open the browser or an Apple pop-up (usage chip, links, Attach, microphone,
# QR scan): the app goes to the background, the tools stop answering, and pop-ups cannot be closed from here.
H=$(cd "$(dirname "$0")" && pwd); . "$H/common.sh"
CLOSE='(()=>{const b=[...document.querySelectorAll("button")].filter(e=>e.offsetParent&&/^Close /.test(e.getAttribute("aria-label")||""));b.reverse().forEach(e=>e.click());return "closed "+b.length})()'
NAMES=()
while IFS='|' read -r LAB NAME; do
  [ -z "$LAB" ] && continue
  if [ "$LAB" = "@reload" ]; then bash "$H/ask.sh" '{"reload":true}' >/dev/null; continue; fi
  if [ "$LAB" = "@close" ]; then REQ=$(python3 -c 'import json,sys; print(json.dumps({"js":sys.argv[1]}))' "$CLOSE"); bash "$H/ask.sh" "$REQ" | grep result; continue; fi
  echo "== $LAB -> $NAME"; bash "$H/click.sh" "$LAB" "$NAME" | grep -E "result|ERROR"
  case "$NAME" in L*) REQ=$(python3 -c 'import json,sys; print(json.dumps({"js":open(sys.argv[1]).read()}))' "$H/controls.js"); bash "$H/ask.sh" "$REQ" | grep result | head -c 1800; echo;; esac
  NAMES+=("$NAME")
done < "$1"
python3 - "$CABLE_DIR" "$2" "${NAMES[@]}" <<'PY'
import sys, os
from PIL import Image
D, sheet, names = sys.argv[1], sys.argv[2], sys.argv[3:]
ims = [Image.open(os.path.join(D, n + '-s.png')) for n in names if os.path.exists(os.path.join(D, n + '-s.png'))]
for i in range(0, len(ims), 4):
    row = ims[i:i+4]; w = sum(x.width for x in row); h = max(x.height for x in row)
    sh = Image.new('RGB', (w, h)); x = 0
    for im in row: sh.paste(im, (x, 0)); x += im.width
    out = os.path.join(D, f'{sheet}-{i//4}.png'); sh.save(out); print(out)
PY
