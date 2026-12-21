#!/bin/bash
# step.sh <js-file-or-inline-js> [picture-name] — runs JS on the phone's page, then takes a picture (WAIT seconds later, default 1.2).
H=$(dirname "$0")
if [ -f "$1" ]; then J=$(cat "$1"); else J="$1"; fi
REQ=$(python3 -c 'import json,sys; print(json.dumps({"js":sys.argv[1],"shot":True,"wait":float(sys.argv[2])}))' "$J" "${WAIT:-1.2}")
bash "$H/ask.sh" "$REQ" "${2:-screen}"
