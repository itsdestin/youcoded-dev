import { defineConfig } from '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop/node_modules/vitest/dist/config.js';
import path from 'path';
const D = '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/hostchanges/desktop';
const ME = '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-sync-build/docs/active/prototypes/2026-11-14-mesh-phase0/hostchange-independent';
const TH = '/tmp/claude-1000/hc-home-' + process.pid; // throwaway HOME, as the project's own config does
export default defineConfig({ root: D, server: { fs: { strict: false } }, resolve: { alias: { vitest: D + '/node_modules/vitest/dist/index.js', electron: path.resolve(D, 'tests/__mocks__/electron.ts') } }, test: { include: [ME + '/*.test.ts'], environment: 'node', testTimeout: 3_000_000, hookTimeout: 60_000, setupFiles: [ME + '/guard-setup.ts'], env: { YOUCODED_NO_ANALYTICS: '1', HOME: TH, USERPROFILE: TH } } });
