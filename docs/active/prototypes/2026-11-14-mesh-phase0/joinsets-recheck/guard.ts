import os from 'os';
// Refuse to run unless HOME is a throwaway directory under the temp dir.
const h = process.env.HOME ?? '';
if (!h.includes('js-recheck-home-') || !h.startsWith(os.tmpdir().replace(/\/$/, ''))) throw new Error('refusing to run: HOME is not the review sandbox: ' + h);
