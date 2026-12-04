// Security-review test config. Runs the checkout's vitest from its desktop/ dir with THIS folder's tests, keeping the
// project's temp-HOME redirect (HOME/USERPROFILE/TMP* all point into a throwaway dir) so nothing touches real app folders.
import fs from 'fs';
import os from 'os';
import path from 'path';

const DESKTOP = process.env.STORAGE_DESKTOP || '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/storage/desktop';
const TMP_REAL = fs.realpathSync.native(os.tmpdir());
const TEST_HOME = path.join(TMP_REAL, `sp-review-home-${process.pid}`);
// GUARD: refuse to run if the sandbox would not be under a temp dir (or if the real HOME is somehow the target).
if (!TEST_HOME.startsWith(TMP_REAL + path.sep) || !/^\/(tmp|var\/tmp)\b|\/tmp\b/.test(TMP_REAL) && !TMP_REAL.includes('tmp')) throw new Error('refusing to run: temp dir is not under a temp location: ' + TMP_REAL);
fs.mkdirSync(path.join(TEST_HOME, '.claude'), { recursive: true });
process.env.YOUCODED_TEST_HOME = TEST_HOME;

export default {
  root: DESKTOP,
  server: { fs: { allow: [DESKTOP, path.resolve(__dirname), fs.realpathSync(path.join(DESKTOP, 'node_modules'))] } },
  test: {
    environment: 'node',
    include: process.env.ONLY ? process.env.ONLY.split(',').map((f) => path.join(DESKTOP, f)) : process.env.BUILDER ? [path.join(DESKTOP, 'tests/mesh/storage-policy.test.ts')] : [path.join(__dirname, 'tests/**/*.test.ts')],
    testTimeout: 280_000, hookTimeout: 30_000,
    fileParallelism: false,
    env: { HOME: TEST_HOME, USERPROFILE: TEST_HOME, TMPDIR: TMP_REAL, TEMP: TMP_REAL, TMP: TMP_REAL, YOUCODED_NO_ANALYTICS: '1', YOUCODED_TEST_HOME: TEST_HOME },
    // WHY a runtime guard too: a test file may not run unless HOME really is the sandbox.
    setupFiles: [path.join(__dirname, 'guard.ts')],
  },
  resolve: { alias: { electron: path.join(DESKTOP, 'tests/__mocks__/electron.ts'), '@src': path.join(DESKTOP, 'src'), '@t': path.join(DESKTOP, 'tests'), vitest: path.join(DESKTOP, 'node_modules/vitest') } },
};
