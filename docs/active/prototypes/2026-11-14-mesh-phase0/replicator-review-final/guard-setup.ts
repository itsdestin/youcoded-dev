// HOME guard: refuse to run if HOME is not under a temp dir (earlier reviewers' configs wrote test noise into the real app log).
import * as os from 'node:os';
const h = os.homedir();
if (!(h.startsWith('/tmp/') || h.startsWith(os.tmpdir() + '/'))) throw new Error('HOME GUARD: homedir ' + h + ' is not under a temp dir');
