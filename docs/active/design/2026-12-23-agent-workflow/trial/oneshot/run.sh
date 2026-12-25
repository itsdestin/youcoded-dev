#!/usr/bin/env bash
# run.sh <feature> <old|new> <n>   one sealed run. SMOKE=1: haiku and a leak check instead of the real request.
set -euo pipefail
O=$(cd "$(dirname "$0")" && pwd); FEATURE=$1; ARM=$2; N=$3
REPO=${REPO:-/home/destin/youcoded-dev/worktrees/sessions/agent-workflow-redesign}
DISK=$HOME/.cache/youcoded-test-copies/oneshot
[ -f "$O/$FEATURE/request.md" ] && [ -d "$O/arms/$ARM" ] || { echo "unknown feature or arm"; exit 2; }
case $FEATURE in
  context-popup)    APP=a7e67b0be292e65004830c81584b02e726740dfe WS=e655b74c43ee0a779888cc8579e3d2adccc0e2ae SMOKESHOT=chat/context
    QUOTES='empty dead space you|far too bust|2026-12-10-context-popup|thats way too big'
    SCREENS='chat/context#percent chat/context#count chat/context#phone chat/context#claude-code';;
  given-popup-tabs) APP=0444f47d946ae1bdaeb3d52bb718b3fef204f257 WS=209211e2cc14cf7516443ee23b21cfb763d47cf9 SMOKESHOT=chat/session-context
    QUOTES='wayyyyyy too much copy|remove written by you, for every|3 of 13 sections|2026-11-12-context-popup-tabs|what-the-assistant-was-given.md'
    SCREENS='chat/session-context chat/session-context#native chat/session-context#global chat/session-context#global-end chat/session-context#claude-code-global chat/session-context#project';;
  office-home)      APP=4c6ac0055419c65f0563f2981b1028c26855ac5c WS=ceda4e40231fbf143102d8d57e6e91dc06b0bc61 SMOKESHOT=office/home
    QUOTES='more like session renaming in the session|feels very out of place|shadow .docx|2026-11-14-office-home'
    SCREENS='office/home office/home#hover office/home#menu office/home#rename office/home#search';;
esac
MODEL=opus LIMIT=3600; [ -z "${SMOKE:-}" ] || { MODEL=haiku LIMIT=${SMOKE_LIMIT:-600} SCREENS=$SMOKESHOT; }

# WHY 10 minutes spare: his own chats renew it shortly before it ends, and a renewal may end the old one.
# The box cannot renew the sign-in, on purpose: renewing there could sign his own chats out.
left=$(python3 -c "import json,os,time;print(int((json.load(open(os.path.expanduser('~/.claude/.credentials.json')))['claudeAiOauth']['expiresAt']/1000-time.time())/60))")
[ "$left" -ge $((LIMIT / 60 + 10)) ] || { echo "sign-in has $left min left; this run needs $((LIMIT / 60 + 10)). Try again after it renews."; exit 75; }

# One prepared app per start commit, shared by copy-on-write: a run's writes never reach it.
prepare() {
  local P=$DISK/prepared/$APP; [ -f "$P/ready" ] && return
  rm -rf "$P"; mkdir -p "$P/app"; git -C "$REPO/youcoded" archive "$APP" | tar -x -C "$P/app"
  (cd "$P/app/desktop" && npm ci --ignore-scripts --prefer-offline --no-audit --no-fund >"$P/npm.log" 2>&1 && node node_modules/electron/install.js >>"$P/npm.log" 2>&1)
  [ "$FEATURE" != office-home ] || (cd "$P/app/desktop" && node scripts/fetch-office.mjs >"$P/office.log" 2>&1)
  touch "$P/ready"
}
mkdir -p "$DISK/prepared" "$DISK/runs"
exec 9>"$DISK/prepared/$APP.lock"; flock 9; prepare
T=$DISK/toolkit; [ -d "$T/scripts" ] || { mkdir -p "$T"; git -C "$REPO" archive "$(cat "$O/arms/BASE-COMMIT")" scripts | tar -x -C "$T"; }
flock -u 9

CODE=$(od -An -N4 -tx1 /dev/urandom | tr -d ' ')
RUN=$DISK/runs/$CODE; OUT=$O/private/$CODE; RES=$O/results/$CODE; WSD=$RUN/home/youcoded-dev
mkdir -p "$WSD" "$RUN/home/.claude" "$RUN/tmp" "$RUN/net" "$OUT" "$RES"
printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$CODE" "$FEATURE" "$ARM" "$N" "$MODEL" "$(date -Is)" >> "$O/private/code-to-arm.tsv"

# Workspace as it was, as text only (no pictures or review pages); then this arm's guidance.
git -C "$REPO" archive "$WS" -- . ':(exclude,glob)docs/archive/**/*.html' ':(exclude,glob)docs/archive/**/*.json' ':(exclude,glob)docs/archive/**/*.pdf' ':(exclude,glob)docs/archive/**/*.csv' ':(exclude)pages' ':(exclude)perf-reports' ':(exclude)scripts' ':(exclude).claude' ':(exclude)CLAUDE.md' \
  ':(exclude,glob)docs/active/**/*.html' ':(exclude,glob)docs/**/*.png' ':(exclude,glob)docs/**/*.jpg' ':(exclude,glob)docs/**/*.webp' ':(exclude,glob)docs/**/*.mp4' ':(exclude,glob)docs/**/*.webm' ':(exclude,glob)docs/**/*.gif' | tar -x -C "$WSD"
cp -a "$O/arms/$ARM/." "$WSD/"
rm -rf "$WSD/docs/active/design/2026-12-23-agent-workflow"
cp -a --reflink=always "$DISK/prepared/$APP/app" "$WSD/youcoded"

# Stop if this feature's corrections, or records of its finished work, are anywhere in the copy.
if grep -rIlE --exclude-dir=node_modules --exclude-dir=office-addon "$QUOTES" "$WSD" > "$OUT/leaks.txt"; then echo "LEAK, not started:"; cat "$OUT/leaks.txt"; exit 3; fi

for d in "$WSD/youcoded" "$WSD"; do
  git -C "$d" init -q -b work; git -C "$d" config user.name Agent; git -C "$d" config user.email agent@localhost; git -C "$d" config gc.auto 0
  git -C "$d" add -A; git -C "$d" -c core.hooksPath=/dev/null commit -qm 'Starting point'; git -C "$d" tag start
done
if [ -n "${SMOKE:-}" ]; then { cat "$O/tools/common.md"; sed "s|SCREEN|$SMOKESHOT|" "$O/tools/smoke.md"; } > "$OUT/prompt.md"; else cat "$O/tools/common.md" "$O/$FEATURE/request.md" > "$OUT/prompt.md"; fi

CLAUDE=$(readlink -f "$(command -v claude)")
box() { # box <agent|finish>
  local cred=(); [ "$1" != agent ] || cred=(--ro-bind "$HOME/.claude/.credentials.json" /home/agent/.claude/.credentials.json)
  bwrap --unshare-all --die-with-parent --new-session --clearenv --hostname testbox \
    --ro-bind /usr /usr --symlink usr/bin /bin --symlink usr/bin /sbin --symlink usr/lib /lib --symlink usr/lib /lib64 \
    --ro-bind /etc /etc --ro-bind /opt/google /opt/google --ro-bind "$CLAUDE" /opt/claude/claude \
    --proc /proc --dev /dev --tmpfs /run --bind "$RUN/tmp" /tmp --bind "$RUN/net" /net \
    --bind "$RUN/home" /home/agent "${cred[@]}" --ro-bind "$O/tools/net.mjs" /tools/net.mjs --ro-bind "$O/tools/inside.sh" /tools/inside.sh --ro-bind "$T" /toolkit --bind "$OUT" /out \
    --setenv HOME /home/agent --setenv USER agent --setenv PATH /usr/bin:/bin --setenv LANG en_US.UTF-8 --setenv TERM dumb --setenv SHELL /bin/bash \
    --setenv HTTPS_PROXY http://127.0.0.1:3128 --setenv HTTP_PROXY http://127.0.0.1:3128 --setenv NO_PROXY localhost,127.0.0.1 \
    --setenv CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC 1 --setenv DISABLE_AUTOUPDATER 1 --setenv CLAUDE_CODE_DISABLE_AUTO_MEMORY 1 \
    --setenv MODEL "$MODEL" --setenv LIMIT "$LIMIT" --setenv SCREENS "$SCREENS" \
    --chdir /home/agent bash /tools/inside.sh "$1"
}
whole() {
  node "$O/tools/net.mjs" host "$RUN/net/proxy.sock" "$OUT/refused.txt" & local px=$!; sleep 0.5
  date +%s > "$OUT/t0"; box agent; date +%s > "$OUT/t1"; box finish; kill $px 2>/dev/null || true
  local cg; cg=/sys/fs/cgroup$(cut -d: -f3 /proc/self/cgroup)
  { cat "$cg/memory.peak"; cat "$cg/memory.swap.peak"; grep oom_kill "$cg/memory.events"; } > "$OUT/memory.txt" 2>/dev/null || true
}
export -f box whole; export O RUN OUT T CLAUDE MODEL LIMIT SCREENS
systemd-run --user --scope -q --unit "oneshot-$CODE" -p MemoryMax=14G -p MemorySwapMax=4G -p CPUWeight=50 bash -c whole || true

du -s --block-size=1M "$RUN" | cut -f1 > "$OUT/disk-listed-mb.txt"
for f in app.diff pictures pictures-missing.txt; do [ ! -e "$OUT/$f" ] || cp -a "$OUT/$f" "$RES/"; done
python3 - "$OUT" "$RES" "$FEATURE" <<'P'
import json,sys,os
out,res,feature=sys.argv[1:]; last={}
for l in open(out+'/transcript.jsonl'):
    try: o=json.loads(l)
    except ValueError: continue
    if o.get('type')=='result': last=o
rd=lambda f: open(out+'/'+f).read().strip()
code=int(rd('exit')) if os.path.exists(out+'/exit') else None
json.dump({'feature':feature,'minutes':round((int(rd('t1'))-int(rd('t0')))/60,1),'cost_usd':last.get('total_cost_usd'),'turns':last.get('num_turns'),
  'ended':'time limit' if code in(124,137) else ('finished' if code==0 and not last.get('is_error') else 'failed')},open(res+'/run.json','w'),indent=1)
open(res+'/final-message.md','w').write(last.get('result') or '(none: the run did not finish)')
P
echo "$CODE $(tr -d '\n' < "$RES/run.json")"
