import * as os from 'node:os';
const h = os.homedir();
if (!(h.startsWith('/tmp/') || h.startsWith(os.tmpdir() + '/'))) throw new Error('HOME GUARD: homedir ' + h + ' is not under a temp dir');
