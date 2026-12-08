// Parity review config: the INTEGRATE checkout's vitest (read-only use), THIS folder's tests, HOME/TMP redirected into a throwaway dir.
import fs from 'fs';
import os from 'os';
import path from 'path';
const DESKTOP = process.env.PR_DESKTOP || '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/integrate/desktop';
const TMP_REAL = fs.realpathSync.native(os.tmpdir());
const TEST_HOME = path.join(TMP_REAL, `pr-review-home-${process.pid}`);
fs.mkdirSync(path.join(TEST_HOME, '.claude'), { recursive: true });
export default {
  root: DESKTOP,
  cacheDir: path.join(TMP_REAL, 'pr-review-vite-cache-' + process.pid),
  server: { fs: { allow: [DESKTOP, path.resolve(__dirname), fs.realpathSync(path.join(DESKTOP, 'node_modules'))] } },
  test: {
    environment: 'node',
    include: [path.join(__dirname, 'tests/**/*.test.ts')],
    testTimeout: 30_000, hookTimeout: 60_000,
    fileParallelism: false, maxWorkers: 1,
    env: { HOME: TEST_HOME, USERPROFILE: TEST_HOME, TMPDIR: TMP_REAL, TEMP: TMP_REAL, TMP: TMP_REAL, YOUCODED_NO_ANALYTICS: '1' },
    setupFiles: [path.join(__dirname, 'guard.ts')],
  },
  resolve: { alias: { electron: path.join(DESKTOP, 'tests/__mocks__/electron.ts'), '@src': path.join(DESKTOP, 'src'), '@t': path.join(DESKTOP, 'tests') } },
};
