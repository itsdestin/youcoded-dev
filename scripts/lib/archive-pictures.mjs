// New session worktrees leave out the pictures and clips of finished design rounds.
//
// WHY (Destin, 2026-12-21, workflow-review deck Q-4 "leave them out"): every worktree carried ~15,000
// archived screenshots (~2.7 GB of ~3.8 GB) that are almost never opened, and a full disk has crashed
// running work. Nothing is deleted: git still tracks every file, and the primary checkout keeps them.
//
// WHY one pattern per EXISTING archive folder, not `docs/archive/**/*.png`: a session archives its own
// finished deck by moving it into a NEW folder there. A blanket pattern would make git refuse to add
// those files ("outside of your sparse-checkout definition") and break close-out.
import { execFileSync } from 'node:child_process';

const PICTURE = /\.(png|jpe?g|webp|gif|webm|mp4)$/i;

/** Tracked paths -> sparse-checkout patterns, or [] when there is nothing to leave out. */
export function archivePicturePatterns(paths) {
  const seen = new Set();
  for (const file of paths) {
    const parts = file.split('/');
    // docs/archive/<kind>/<round>/…: a picture lying directly in docs/archive/<kind>/ stays.
    if (parts[0] !== 'docs' || parts[1] !== 'archive' || parts.length < 5 || !PICTURE.test(file)) continue;
    const folder = parts.slice(0, 4).join('/').replace(/[\\*?[\]!# ]/g, '\\$&'); // literal names, never globs
    seen.add(`!/${folder}/**/*.${file.split('.').pop()}`);
  }
  return seen.size ? ['/*', ...[...seen].sort()] : [];
}

/**
 * Fill a worktree made with `git worktree add --no-checkout`, leaving the archived pictures out.
 * Returns true when they were left out. Any trouble setting that up falls back to a full checkout:
 * a big folder is a nuisance, a session that cannot start is not acceptable.
 */
export function checkoutWithoutArchivePictures(worktree, hooks) {
  const git = (args, input) => execFileSync('git', ['-C', worktree, '-c', `core.hooksPath=${hooks}`, ...args],
    { encoding: 'utf8', input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  let skipped = false;
  try {
    const patterns = archivePicturePatterns(git(['ls-tree', '-r', '-z', '--name-only', 'HEAD', '--', 'docs/archive']).split('\0'));
    if (patterns.length) {
      git(['sparse-checkout', 'set', '--no-cone', '--stdin'], `${patterns.join('\n')}\n`);
      skipped = true;
    }
  } catch {
    try { git(['sparse-checkout', 'disable']); } catch { /* it was never switched on */ }
  }
  git(['checkout', '--quiet']);
  return skipped;
}
