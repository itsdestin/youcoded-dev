#!/usr/bin/env bash
# install.sh — put the nightly-pull timer on THIS computer (user-level systemd; no sudo, nothing outside ~/.config/systemd/user).
#   bash scripts/timers/install.sh            copy the two unit files only (the timer stays OFF)
#   bash scripts/timers/install.sh --enable   copy them and switch the timer on
#   bash scripts/timers/install.sh --remove   switch it off and delete the files
# WHY separate steps: Destin approved the timer but it goes on only after the work is merged into the shared checkout.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
dest="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
case "${1:-}" in
  --remove)
    systemctl --user disable --now youcoded-nightly-pull.timer 2>/dev/null || true
    rm -f "$dest/youcoded-nightly-pull.timer" "$dest/youcoded-nightly-pull.service"
    systemctl --user daemon-reload; echo "removed" ;;
  ""|--enable)
    mkdir -p "$dest"
    cp "$here/youcoded-nightly-pull.service" "$here/youcoded-nightly-pull.timer" "$dest/"
    systemctl --user daemon-reload
    if [ "${1:-}" = "--enable" ]; then
      systemctl --user enable --now youcoded-nightly-pull.timer
      systemctl --user list-timers youcoded-nightly-pull.timer --no-pager
    else echo "copied to $dest (timer NOT enabled; run with --enable)"; fi ;;
  *) echo "usage: install.sh [--enable|--remove]" >&2; exit 2 ;;
esac
