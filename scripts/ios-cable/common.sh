# Shared settings for the iPhone cable tools (sourced, not run). See README.md.
# CABLE_DIR: scratch folder for requests, answers and pictures. PMD3: the pymobiledevice3 command.
CABLE_DIR=${CABLE_DIR:-$HOME/.cache/youcoded-ios-cable}
PMD3=${PMD3:-$HOME/.local/share/youcoded-dev/pmd3/bin/pymobiledevice3}
APP_ID=com.youcoded.app
mkdir -p "$CABLE_DIR"
# WHY a function, not plain afcclient: afcclient reads stdin and hangs a loop without </dev/null.
afc() { timeout "${AFC_TIMEOUT:-20}" afcclient --documents "$APP_ID" "$@" </dev/null >/dev/null 2>&1; }
