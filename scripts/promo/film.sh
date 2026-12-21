#!/usr/bin/env bash
# Films every promo scene against <worktree>, into scripts/promo/footage/, and
# writes the footage-review page for Destin.
# Usage: bash scripts/promo/film.sh <worktree-or-path> [scene ...]
set -euo pipefail
# Recordings keep full priority: the shared screenshot engine otherwise steps aside (scripts/lib/background-priority.mjs),
# and on a busy computer that could drop frames from a film.
export YC_FULL_PRIORITY=1
HERE="$(cd "$(dirname "$0")" && pwd)"; WS="$(cd "$HERE/../.." && pwd)"
TARGET="${1:?worktree name or path}"; shift || true
if [[ -d "$WS/worktrees/$TARGET/desktop" ]]; then TDIR="$WS/worktrees/$TARGET"
elif [[ -d "$TARGET/desktop" ]]; then TDIR="$(cd "$TARGET" && pwd)"
else TDIR="$WS/youcoded"; fi
OUT="$HERE/public/footage"; mkdir -p "$OUT"   # Remotion serves public/ — the clips and marks live there directly
# Posters and one still per mark go to out/review/ (gitignored) — copy the ones a check-in needs into that
# film's docs folder. (They went straight into docs/archive/prototypes/promo-2026-09 for the first film.)
REVIEW="$HERE/out/review"; mkdir -p "$REVIEW/footage"

# This used to boot its own workbench on a fixed port (:5473, offset 300) and
# refuse to run against a foreign one serving the wrong tree — record.mjs now
# builds+serves $TDIR itself through scripts/shoot/engine.mjs (WORKTREE=$TDIR
# below), on a free port, cached after the first scene, so there is nothing
# left here to boot or guard.

# Round three (storyboard-v3): promo-remote, promo-phone, promo-takeover and
# promo-idle-midnight are retired — the phone beat is one phone clip now, and
# the cold open sits in Cotton Candy Sky.
ALL=(promo-idle-cotton promo-quick-chip promo-theme promo-model promo-sheet promo-project promo-games-lobby promo-connect4 promo-chess promo-flappy promo-conversations promo-anydevice promo-phone-takeover promo-market promo-idle-golden)
# A partial re-film ([scene ...]) still rewrites the review page for EVERY scene,
# so re-filming one never turns the page into a one-entry page.
SCENES=("$@"); [[ ${#SCENES[@]} -gt 0 ]] || SCENES=("${ALL[@]}")
FAILED=()
for s in "${SCENES[@]}"; do
  echo "[film] $s"
  if WORKTREE="$TDIR" node "$WS/scripts/ui-review/record.mjs" "$WS/scripts/ui-review/scenes/$s.json" "$OUT/$s"; then
    cp "$OUT/$s.webp" "$REVIEW/footage/$s.webp"
    # One still per MARK, at the mark's end: the frame the edit will cut on.
    # Verifying a take means looking at these, not scrubbing the clip — a mark
    # that lands on a stale theme or a half-open menu is invisible in a poster.
    mkdir -p "$REVIEW/marks"; rm -f "$REVIEW/marks/$s-"*.png
    node -e '
      const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
      for (const a of m.actions) if (a.mark) console.log(`${a.mark}\t${a.end}`);
    ' "$OUT/$s.marks.json" | while IFS=$'\t' read -r mark at; do
      ffmpeg -y -loglevel error -ss "$at" -i "$OUT/$s.webm" -frames:v 1 "$REVIEW/marks/$s-$mark.png"
    done
  else FAILED+=("$s"); fi
done
{
  echo "# Promo footage — review"; echo; echo "Filmed $(date -I) from \`$TDIR\`. One poster (the last frame) per scene; the clips and marks are in \`scripts/promo/public/footage/\`."; echo
  for s in "${ALL[@]}"; do echo "## $s"; echo; echo "![$s](footage/$s.webp)"; echo; done
  [[ ${#FAILED[@]} -eq 0 ]] || { echo "## Failed"; printf -- '- %s\n' "${FAILED[@]}"; }
} > "$REVIEW/footage-review.md"
echo "[film] done — ${#FAILED[@]} failed; review: $REVIEW/footage-review.md"
[[ ${#FAILED[@]} -eq 0 ]]
