#!/bin/bash
# click.sh "<label prefix>" <picture-name> — taps the first visible control whose label starts with the prefix, then
# takes a picture. Prints "clicked: <label>" or "NOT FOUND". Hidden-but-mounted panels count as visible here, so prefer
# a prefix unique to the screen you are on.
H=$(dirname "$0")
J=$(python3 - "$1" <<'PY'
import json,sys
p=json.dumps(sys.argv[1])
print('(()=>{const lab=e=>(e.getAttribute("aria-label")||e.textContent||"").trim();const all=[...document.querySelectorAll("button,[role=button],a,[role=tab],[role=menuitem]")].filter(e=>e.offsetParent);const t=all.find(e=>lab(e).startsWith('+p+'));if(!t)return "NOT FOUND";t.click();return "clicked: "+lab(t).slice(0,50);})()')
PY
)
WAIT=${WAIT:-1.2} bash "$H/step.sh" "$J" "$2"
