// Reviewer's config: runs ONLY the combine-review tests against the combine checkout, keeping the project's temp-HOME redirect (same env block as desktop/vitest.config.ts).
import fs from 'fs';
import path from 'path';
import os from 'os';
const CHECKOUT = '/home/destin/youcoded-dev/worktrees/sessions/64-mesh-scratch/integrate/desktop';
const TMP_REAL = fs.realpathSync.native(os.tmpdir());
const TEST_HOME = path.join(TMP_REAL, `youcoded-vitest-home-${process.pid}`);
process.env.YOUCODED_TEST_HOME = TEST_HOME;
export default ({
  root: CHECKOUT,
  server: { fs: { allow: [CHECKOUT, __dirname, fs.realpathSync(path.join(CHECKOUT, 'node_modules'))] } },
  test: {
    include: [path.join(__dirname, process.env.RECHECK_FILE ?? '*.test.ts')],
    globalSetup: [path.join(CHECKOUT, 'tests/global-setup.ts')],
    environment: 'node',
    testTimeout: 600_000, hookTimeout: 60_000,
    maxWorkers: 2, fileParallelism: true,
    alias: { electron: path.join(CHECKOUT, 'tests/__mocks__/electron.ts') },
    env: { YOUCODED_NO_ANALYTICS: '1', HOME: TEST_HOME, USERPROFILE: TEST_HOME, TMPDIR: TMP_REAL, TEMP: TMP_REAL, TMP: TMP_REAL, YOUCODED_REAL_HOME: os.homedir(), YOUCODED_TEST_HOME: TEST_HOME },
  },
});
