#!/bin/bash
# Runs the app-side attack tests with the app's vitest (temp-HOME redirect kept via the config in this folder).
D="$(cd "$(dirname "$0")" && pwd)"
cd "$D/../../../../../youcoded/desktop" && ./node_modules/.bin/vitest run --config "$D/vitest.config.ts" "$@" 2>&1 | tail -${TAILN:-60}
