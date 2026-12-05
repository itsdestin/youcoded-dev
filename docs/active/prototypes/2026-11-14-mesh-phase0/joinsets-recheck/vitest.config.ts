// Joining-two-sets review config: the checkout's vitest from its desktop/ dir, THIS folder's tests, the project's temp-HOME redirect kept (HOME/USERPROFILE/TMP* all into a throwaway dir).
import fs from 'fs';
import os from 'os';
import path from 'path';

const DESKTOP = process.env.JS_DESKTOP || '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/integrate/desktop';
const TMP_REAL = fs.realpathSync.native(os.tmpdir());
const TEST_HOME = path.join(TMP_REAL, `js-recheck-home-${process.pid}`);
if (!TMP_REAL.includes('tmp')) throw new Error('refusing to run: temp dir is not under a temp location: ' + TMP_REAL);
fs.mkdirSync(path.join(TEST_HOME, '.claude'), { recursive: true });
process.env.YOUCODED_TEST_HOME = TEST_HOME;

export default {
  root: DESKTOP,
  cacheDir: path.join(TMP_REAL, 'js-recheck-vite-cache-' + process.pid),
  server: { fs: { allow: [DESKTOP, path.resolve(__dirname), fs.realpathSync(path.join(DESKTOP, 'node_modules'))] } },
  test: {
    environment: 'node',
    include: [path.join(__dirname, 'tests/**/*.test.ts')],
    testTimeout: 600_000, hookTimeout: 60_000,
    fileParallelism: false, maxWorkers: 1,
    env: { HOME: TEST_HOME, USERPROFILE: TEST_HOME, TMPDIR: TMP_REAL, TEMP: TMP_REAL, TMP: TMP_REAL, YOUCODED_NO_ANALYTICS: '1', YOUCODED_TEST_HOME: TEST_HOME },
    setupFiles: [path.join(__dirname, 'guard.ts')],
  },
  resolve: { alias: { electron: path.join(DESKTOP, 'tests/__mocks__/electron.ts'), '@src': path.join(DESKTOP, 'src'), '@t': path.join(DESKTOP, 'tests') } },
};
