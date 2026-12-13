#!/bin/bash
# ship.sh [run-id] — waits for the "iPhone cable copy" build on GitHub (the one for the app worktree's HEAD, or the
# given run id), downloads it, unlocks it with the private phrase, installs it on the plugged-in test iPhone and
# opens the app. Needs ~/.config/youcoded-dev/ios-cable.key (never print or commit it) and pymobiledevice3 (common.sh).
# A build is only made when a pushed commit changes youcoded/ios/CABLE_BUILD; pass the run id to install an earlier
# build after a later commit (a merge) moved HEAD.
set -u
H=$(cd "$(dirname "$0")" && pwd); . "$H/common.sh"
REPO=${REPO:-$(cd "$H/../../youcoded" && pwd)}
cd "$REPO" || exit 1
id=${1:-}
if [ -z "$id" ]; then
  SHA=$(git rev-parse HEAD)
  for i in $(seq 1 30); do id=$(gh run list --workflow ios-cable.yml -c "$SHA" -L 1 --json databaseId -q '.[0].databaseId' 2>/dev/null); [ -n "$id" ] && break; sleep 10; done
  [ -n "$id" ] || { echo "no cable build found for $SHA (did the commit change ios/CABLE_BUILD?)"; exit 1; }
fi
c=""
for i in $(seq 1 6); do gh run watch "$id" --exit-status >/dev/null 2>&1; c=$(gh run view "$id" --json conclusion -q .conclusion 2>/dev/null); [ -n "$c" ] && break; sleep 30; done
echo "build $id: $c"
if [ "$c" != success ]; then gh run view "$id" --log-failed 2>/dev/null | cut -f3- | cut -c30-330 | grep -iE "error|fail" | tail -25; exit 1; fi
# WHY check before downloading: an unplugged phone used to fail deep in the install with a usbmuxd error.
if ! "$PMD3" usbmux list 2>/dev/null | grep -q '"ConnectionType"'; then echo "No iPhone on the cable: plug it in, unlock it, then run: $0 $id"; exit 2; fi
D=$(mktemp -d)
gh run download "$id" -n cable-copy -D "$D" || exit 1
openssl enc -d -aes-256-cbc -pbkdf2 -pass "file:$HOME/.config/youcoded-dev/ios-cable.key" -in "$D/YouCoded.ipa.enc" -out "$D/YouCoded.ipa" || exit 1
timeout 300 "$PMD3" apps install "$D/YouCoded.ipa" </dev/null 2>&1 | grep -E "succeed|rror|ailed" | cut -c1-200
cp "$D/YouCoded.ipa" "$CABLE_DIR/YouCoded-last.ipa" 2>/dev/null
timeout 60 "$PMD3" developer dvt launch --kill-existing "$APP_ID" </dev/null 2>&1 | tail -1 | cut -c1-120
rm -rf "$D"
