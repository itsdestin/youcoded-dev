// Runs the white-hat tests with the app's own vitest settings, INCLUDING its throwaway-HOME redirect (HOME/USERPROFILE/TMPDIR point at a
// per-run sandbox via the project config's env block and tests/global-setup.ts). Only the test file list is replaced.
import path from 'path';
import base from '../../../../../youcoded/desktop/vitest.config';

const DESKTOP = path.resolve(__dirname, '../../../../../youcoded/desktop');
const proj: any = (base as any).test.projects[0];
export default ({
  root: DESKTOP,
  plugins: proj.plugins,
  server: proj.server,
  test: {
    ...proj.test,
    name: 'whitehat',
    include: [path.join(__dirname, 'app-tests/*.test.ts')],
    alias: { ...proj.test.alias, '@mesh': path.join(DESKTOP, 'src/main/mesh'), '@mtests': path.join(DESKTOP, 'tests/mesh') },
  },
});
