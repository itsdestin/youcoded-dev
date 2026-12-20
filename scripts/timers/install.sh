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
    # WHY the PATH is worked out here (review nit): a user service starts with a short PATH, and node or gh may live under ~/.local or a
    # version manager. Put the folders where THIS computer's node and gh actually are in front of the standard ones. (Here both are in /usr/bin.)
    p="/usr/local/bin:/usr/bin:/bin"
    for tool in node gh; do
      t="$(command -v "$tool" || true)"
      if [ -n "$t" ]; then p="$(dirname "$(readlink -f "$t")"):$(dirname "$t"):$p"; else echo "warning: $tool not found on this computer; the nightly pull will fail until it is installed" >&2; fi
    done
    sed -i "s|^Environment=PATH=.*|Environment=PATH=$p|" "$dest/youcoded-nightly-pull.service"
    systemctl --user daemon-reload
    if [ "${1:-}" = "--enable" ]; then
      systemctl --user enable --now youcoded-nightly-pull.timer
      systemctl --user list-timers youcoded-nightly-pull.timer --no-pager
    else echo "copied to $dest (timer NOT enabled; run with --enable)"; fi ;;
  *) echo "usage: install.sh [--enable|--remove]" >&2; exit 2 ;;
esac
