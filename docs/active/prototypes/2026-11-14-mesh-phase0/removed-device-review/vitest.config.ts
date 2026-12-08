// Removed-device review config: the REPAIR checkout's vitest, THIS folder's tests, HOME/TMP redirected into a throwaway dir.
import fs from 'fs';
import os from 'os';
import path from 'path';
const DESKTOP = process.env.RD_DESKTOP || '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/repair/desktop';
const TMP_REAL = fs.realpathSync.native(os.tmpdir());
const TEST_HOME = path.join(TMP_REAL, `rd-review-home-${process.pid}`);
fs.mkdirSync(path.join(TEST_HOME, '.claude'), { recursive: true });
process.env.YOUCODED_TEST_HOME = TEST_HOME;
export default {
  root: DESKTOP,
  cacheDir: path.join(TMP_REAL, 'rd-review-vite-cache-' + process.pid),
  server: { fs: { allow: [DESKTOP, path.resolve(__dirname), fs.realpathSync(path.join(DESKTOP, 'node_modules'))] } },
  test: {
    environment: 'node',
    include: [path.join(__dirname, 'tests/**/*.test.ts')],
    testTimeout: 900_000, hookTimeout: 60_000,
    fileParallelism: false, maxWorkers: 1,
    env: { HOME: TEST_HOME, USERPROFILE: TEST_HOME, TMPDIR: TMP_REAL, TEMP: TMP_REAL, TMP: TMP_REAL, YOUCODED_NO_ANALYTICS: '1', YOUCODED_TEST_HOME: TEST_HOME, YOUCODED_REAL_HOME: os.homedir() },
    setupFiles: [path.join(__dirname, 'guard.ts')],
  },
  resolve: { alias: { electron: path.join(DESKTOP, 'tests/__mocks__/electron.ts'), '@src': path.join(DESKTOP, 'src'), '@t': path.join(DESKTOP, 'tests') } },
};
