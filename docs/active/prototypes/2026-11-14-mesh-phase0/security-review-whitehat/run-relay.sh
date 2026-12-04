#!/bin/bash
# Copies the relay attack tests into the HEAD copy of the worker and runs them there.
D="$(cd "$(dirname "$0")" && pwd)"
cp "$D"/relay-tests/*.test.ts "$D"/scratch/worker-head/worker/test/
cd "$D"/scratch/worker-head/worker && ./node_modules/.bin/vitest run test/wh-relay.test.ts 2>&1 | grep -v -i "warning\|unsafe\|analytics_engine\|not what you\|Please add\|^$"
