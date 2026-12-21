// Tests for the glob-guard PreToolUse hook.
//
// The dangerous failure here is a FALSE POSITIVE — a hook that blocks a working
// command costs far more than the wasted calls it exists to prevent. So the
// "must allow" list is deliberately much longer than the "must block" list, and
// every "must block" case is one actually observed in the 2026-08-26 → 08-28
// session transcripts.
//
// Run: node --test .claude/hooks/glob-guard.test.mjs

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HOOK = path.join(path.dirname(fileURLToPath(import.meta.url)), 'glob-guard.py');

// A fixture with known contents, so "matches something" is deterministic.
const CWD = mkdtempSync(path.join(tmpdir(), 'glob-guard-'));
mkdirSync(path.join(CWD, 'src'));
writeFileSync(path.join(CWD, 'src', 'a.ts'), '');
writeFileSync(path.join(CWD, 'notes.md'), '');
process.on('exit', () => rmSync(CWD, { recursive: true, force: true }));

/** @returns {{blocked: boolean, message: string}} */
// WHY an empty fake /proc: the hook refuses to signal Destin's LIVE app, looked up
// by pid in /proc. Against the real one, a literal like `kill -9 4321 5678` failed
// the day pid 4321 was the live app's zygote (2026-09-27). The live-app cases below
// build their own fake /proc (runProc); every other case sees no processes at all.
const NO_PROC = mkdtempSync(path.join(tmpdir(), 'glob-guard-noproc-'));
process.on('exit', () => rmSync(NO_PROC, { recursive: true, force: true }));

function run(command, tool_name = 'Bash') {
  const r = spawnSync('python3', [HOOK], {
    input: JSON.stringify({ tool_name, tool_input: { command }, cwd: CWD }),
    encoding: 'utf8', env: { ...process.env, GLOB_GUARD_PROC: NO_PROC },
  });
  return { blocked: r.status === 2, message: (r.stderr || '').trim() };
}

// ---------------------------------------------------------------------------
// MUST BLOCK — every one of these was a real wasted call in the transcripts
// ---------------------------------------------------------------------------

// Guard 3: `rg` with -r clustered. Observed 2026-09-03 — a session typed
// `rg -rn "cacheReadTokens" ...` out of grep muscle memory, got every match
// with the text replaced by the literal "n", exit 0, and nearly read it as
// real output. Its sibling `rg -nr` prints nothing at all and exits 1, which
// is worse: a manufactured clean negative for a string that is present.
test('blocks rg -rn (grep muscle memory; silently replaces matches with "n")', () => {
  const { blocked, message } = run('rg -rn "cacheReadTokens" src');
  assert.ok(blocked);
  assert.match(message, /--replace/);
});

test('blocks rg -nr (r eats the pattern; prints nothing, exits 1 — a fake negative)', () => {
  assert.ok(run('rg -nr alpha src').blocked);
});

test('blocks the cluster wherever it sits in the argument list', () => {
  assert.ok(run('rg --hidden -rl TODO .').blocked);
});

test('blocks it after a pipe too', () => {
  assert.ok(run('cat x | rg -rn foo').blocked);
});

test('ALLOWS a genuine unclustered replace', () => {
  assert.equal(run("rg -r X alpha g.txt").blocked, false);
});

test('ALLOWS ordinary rg flags with no r in the cluster', () => {
  assert.equal(run('rg -n "cacheReadTokens" src').blocked, false);
  assert.equal(run("rg -ln 'TODO' src").blocked, false);
  assert.equal(run("rg -o -a 'total_input_tokens' bin").blocked, false);
  assert.equal(run("rg -A 4 -B 2 'pat' src").blocked, false);
});

test('ALLOWS -r clusters on OTHER tools — this is a ripgrep-only trap', () => {
  assert.equal(run("sed -rn 's/a/b/p' file").blocked, false);
  assert.equal(run('ls -lr').blocked, false);
});

test('ALLOWS it inside a heredoc body, which is data not a command', () => {
  assert.equal(run("cat <<'EOF'\nrg -rn example\nEOF").blocked, false);
});

const MUST_BLOCK = [
  // The 35-hit shape: pattern option, unquoted glob.
  'grep -rn "download" --include=*.ts --include=*.tsx desktop/src',
  'grep -rn "lastUsedModel" src/renderer --include=*.tsx',
  'grep -rn "structuredPatch" src/ --include=*.ts --include=*.tsx',
  // Same class, other tools.
  'find . -name *.ts',
  'rg -n foo -g *.ts src',
  'find . -iname *.gguf',
  'grep -rn foo --exclude=*.map src',
];

for (const cmd of MUST_BLOCK) {
  test(`blocks: ${cmd}`, () => {
    const { blocked, message } = run(cmd);
    assert.equal(blocked, true, `should have been blocked: ${cmd}`);
    assert.match(message, /zsh/, 'message must explain why');
  });
}

test('a pattern option is blocked even when the glob DOES match', () => {
  // src/a.ts exists, so zsh would silently substitute it and grep would search
  // for the wrong thing — worse than aborting, because it looks like it worked.
  assert.equal(run('grep -rn foo --include=*.ts src').blocked, true);
});

// ---------------------------------------------------------------------------
// Deliberately NOT checked: bare glob arguments.
//
// Whether these abort depends on the directory the glob resolves against, and
// nearly every command here `cd`s first — so the cwd the hook is handed is not
// the one that matters. Replaying all 5,086 real Bash calls from the 46 sessions,
// checking these would have caught 32 more aborts and wrongly blocked 263 working
// commands. CLAUDE.md covers this half instead. Pinned so nobody "improves" it back.
// ---------------------------------------------------------------------------

const OUT_OF_SCOPE = [
  'ls -d /home/destin/.config/YouCoded*',
  'cat src/main/remote-shim*',
  'curl -s http://127.0.0.1:5333/?mode=workbench',
];

for (const cmd of OUT_OF_SCOPE) {
  test(`out of scope (bare glob, cwd-dependent): ${cmd}`, () => {
    assert.equal(run(cmd).blocked, false);
  });
}

// ---------------------------------------------------------------------------
// MUST ALLOW — false positives are the expensive failure
// ---------------------------------------------------------------------------

const MUST_ALLOW = [
  // Correctly quoted globs, in every spelling.
  `rg -n "sessionId" -g '*.ts' src`,
  `grep -rn foo "--include=*.ts" src`,
  `grep -rn foo --include="*.ts" src`,
  `find . -name "*.ts"`,
  `rg -n foo --glob '!**/dist/**' src`,
  // Bare globs that DO match here — a working idiom, must pass through.
  'ls *.md',
  'ls -d src/*',
  'cat notes.m*',
  // No glob at all.
  'git log --oneline -5',
  'npm run build',
  'sed -n "1,80p" notes.md',
  `sed -n '1,5p' notes.md`,
  `awk '{print $1}' notes.md`,
  'wc -l notes.md',
  // Quoted text that merely contains glob characters.
  'echo "test * ? [a-z]"',
  `python3 -c "print('*.ts')"`,
  `git commit -m "fix: handle *.ts properly"`,
  // Shell syntax that is not a glob.
  '[ -f notes.md ] && echo yes',
  'ls notes.md 2>&1 | head -3',
  'test -d src && echo ok',
  // Heredocs: the body is data, and no tokenizer can tell otherwise.
  `cat > out.txt <<'EOF'\ngrep -rn x --include=*.ts src\nEOF`,
  `python3 - <<'PY'\nimport glob\nprint(glob.glob("*.ts"))\nPY`,
  // Command substitution and parameter expansion — not globs the shell resolves here.
  'echo $(ls)',
  'col=${pair%%:*}; echo $col',
  // `for f in ${files}` used to sit here as "not a glob" — true, but guard 7 (2026-09-16)
  // blocks it for a different reason: zsh will not split it. The explicit form stays allowed.
  'for f in ${=files}; do echo $f; done',
  // Malformed input must fail open, never block.
  `grep -rn "unbalanced src`,
];

for (const cmd of MUST_ALLOW) {
  test(`allows: ${cmd.split('\n')[0].slice(0, 60)}`, () => {
    const { blocked, message } = run(cmd);
    assert.equal(blocked, false, `false positive on: ${cmd}\nhook said: ${message}`);
  });
}

// ---------------------------------------------------------------------------
// The hook must never take a session down
// ---------------------------------------------------------------------------

test('ignores non-Bash tools', () => {
  assert.equal(run('grep -rn foo --include=*.ts src', 'Read').blocked, false);
});

test('survives a malformed payload', () => {
  const r = spawnSync('python3', [HOOK], { input: 'not json at all', encoding: 'utf8' });
  assert.equal(r.status, 0);
});

test('survives an empty payload', () => {
  const r = spawnSync('python3', [HOOK], { input: '{}', encoding: 'utf8' });
  assert.equal(r.status, 0);
});

test('survives a missing command field', () => {
  const r = spawnSync('python3', [HOOK], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: {} }),
    encoding: 'utf8',
  });
  assert.equal(r.status, 0);
});

// ---------------------------------------------------------------------------
// Guard 2 — `pkill -f`, which in this harness always kills the calling shell
// ---------------------------------------------------------------------------
// Verified 2026-09-03: `pkill -f "zzz-unique-marker-qq7"` (matching nothing else on the
// machine) exited 144 and the following `echo` never ran — the pattern matched the
// `zsh -c '<whole command>'` wrapper Claude Code runs every Bash call through.

for (const cmd of [
  'pkill -f deck-render-',
  'pkill -f "some pattern"',
  'pkill -9 -f node',
  'pkill -fe node',
  'ls && pkill -f vite',
  'foo; pkill -f bar',
]) {
  test(`blocks: ${cmd}`, () => {
    const { blocked, message } = run(cmd);
    assert.equal(blocked, true, `should have blocked: ${cmd}`);
    assert.match(message, /kills the shell running your command|cannot work here/);
    assert.match(message, /pgrep -af/, 'must name the safe alternative');
  });
}

// A heredoc BODY is data, but the shell after the heredoc is still shell: this exact shape
// slipped through the blanket `<<` exemption on 2026-09-04 and killed the shell.
test('blocks: pkill -f after a heredoc', () => {
  const { blocked } = run("cat > /tmp/x <<'EOF'\nhello\nEOF\npkill -f script-editor; echo survived");
  assert.equal(blocked, true);
});
test('allows: pkill -f inside a heredoc body', () => {
  const { blocked } = run("cat <<'EOF'\npkill -f node is the trap\nEOF");
  assert.equal(blocked, false);
});

// ---------------------------------------------------------------------------
// Guard 4 — `pgrep -f` as a loop/if condition: it always matches the wrapper, so it never ends
// ---------------------------------------------------------------------------
for (const cmd of [
  'until ! pgrep -f "remotion render" >/dev/null; do sleep 3; done; echo done',
  'while pgrep -f vite; do sleep 1; done',
  'if pgrep -af "python3 serve.py" >/dev/null; then echo running; fi',
]) {
  test(`blocks: ${cmd}`, () => {
    const { blocked, message } = run(cmd);
    assert.equal(blocked, true, `should have blocked: ${cmd}`);
    assert.match(message, /never turns false|never ends/);
    assert.match(message, /run_in_background|flock/, 'must name the way to wait');
  });
}
for (const cmd of [
  'until [ -f out/done ]; do sleep 2; done',
  'pgrep -af node | rg -v pgrep',
  'while read -r l; do echo "$l"; done < list',
]) {
  test(`allows: ${cmd}`, () => {
    assert.equal(run(cmd).blocked, false, `should have allowed: ${cmd}`);
  });
}

for (const cmd of [
  'pgrep -af node',            // read-only: signals nothing
  'pgrep -f node | head',
  'pkill node',                // matches process NAMES, not command lines — safe
  'pkill -9 chrome',
  'kill 1234 5678',
  'echo "pkill -f is the trap"',
  'rg -n "pkill -f" docs/',
]) {
  test(`allows: ${cmd}`, () => {
    const { blocked, message } = run(cmd);
    assert.equal(blocked, false, `false positive on: ${cmd}\nhook said: ${message}`);
  });
}

// Guard 5: `kill <pid>` aimed at the live app. Observed 2026-09-04 — a session killed the
// live app's llama-server with a pid remembered from an earlier listing. The tests point the
// hook at a fake /proc so they never depend on what is running on this machine.
const PROC = mkdtempSync(path.join(tmpdir(), 'glob-guard-proc-'));
process.on('exit', () => rmSync(PROC, { recursive: true, force: true }));
function fakeProc(pid, argv) {
  mkdirSync(path.join(PROC, String(pid)), { recursive: true });
  writeFileSync(path.join(PROC, String(pid), 'cmdline'), argv.join('\0') + '\0');
}
fakeProc(4101, ['/home/destin/.config/youcoded/engine/b10665-vulkan/llama-b10665/llama-server', '--port', '9920']);
fakeProc(4102, ['/opt/YouCoded/youcoded', '--type=zygote']);
fakeProc(4103, ['/home/destin/.config/youcoded-dev/engine/b10665-vulkan/llama-b10665/llama-server', '--port', '8199']);
fakeProc(4104, ['node', 'scripts/ui-review/shot.mjs']);
function runProc(command) {
  const r = spawnSync('python3', [HOOK], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: CWD }),
    encoding: 'utf8', env: { ...process.env, GLOB_GUARD_PROC: PROC },
  });
  return { blocked: r.status === 2, message: (r.stderr || '').trim() };
}
test('blocks kill of the live app engine (its cmdline is under /.config/youcoded/)', () => {
  const { blocked, message } = runProc('kill 4101');
  assert.ok(blocked);
  assert.match(message, /LIVE YouCoded app/);
  assert.match(message, /4101/);
});
test('blocks kill of the built app binary, with a signal, and after a semicolon', () => {
  assert.ok(runProc('kill -9 4102').blocked);
  assert.ok(runProc('echo x; kill -TERM 4102').blocked);
  assert.ok(runProc('kill 4104 4102').blocked);
});
test('ALLOWS kill of a dev-profile engine (youcoded-dev/ is not youcoded/) and of unrelated processes', () => {
  assert.equal(runProc('kill 4103').blocked, false);
  assert.equal(runProc('kill 4104').blocked, false);
  assert.equal(runProc('kill 4103 4104').blocked, false);
});
test('ALLOWS kill -0 (a liveness probe) even on the live app, and pids /proc does not know', () => {
  assert.equal(runProc('kill -0 4101').blocked, false);
  assert.equal(runProc('kill 999999').blocked, false);
});
test('ALLOWS kill with a shell variable or job spec — nothing numeric to look up', () => {
  assert.equal(runProc('P=$(ss -ltnp | rg ":8199" | rg -o "pid=[0-9]+" | cut -d= -f2); kill "$P"').blocked, false);
  assert.equal(runProc('kill %1').blocked, false);
});

// ── guard 6: restoring a tracked file from a hand-made backup ──────────────────
// The command shape below is the one that silently reverted a finished fix on
// 2026-09-05: the save half never ran (wrong cwd), the restore half ran anyway
// against a stale .bak, and it printed nothing and exited 0.
function runInRepo(command) {
  const repo = mkdtempSync(path.join(tmpdir(), 'globguard-repo-'));
  spawnSync('git', ['init', '-q'], { cwd: repo });
  writeFileSync(path.join(repo, 'tracked.ts'), 'export const a = 1;\n');
  writeFileSync(path.join(repo, 'untracked.ts'), 'export const b = 2;\n');
  spawnSync('git', ['add', 'tracked.ts'], { cwd: repo });
  spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', 'x'], { cwd: repo });
  const r = spawnSync('python3', [HOOK], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: repo }),
    encoding: 'utf8',
  });
  rmSync(repo, { recursive: true, force: true });
  return { blocked: r.status === 2, message: (r.stderr || '').trim() };
}

test('blocks restoring a TRACKED file from a .bak, and says to use git instead', () => {
  const { blocked, message } = runInRepo('cp /tmp/x/ib.bak tracked.ts');
  assert.ok(blocked);
  assert.match(message, /git checkout -- tracked\.ts/);
});

test('blocks it inside the chained shape that caused the incident', () => {
  assert.ok(runInRepo(
    'cp tracked.ts /tmp/x/ib.bak && python3 -c "mutate()"; cd .. && cp /tmp/x/ib.bak tracked.ts',
  ).blocked);
  // mv is the same hazard.
  assert.ok(runInRepo('mv /tmp/x/ib.orig tracked.ts').blocked);
});

test('ALLOWS making a backup — only restoring over version control is refused', () => {
  assert.equal(runInRepo('cp tracked.ts /tmp/x/ib.bak').blocked, false);
});

test('ALLOWS restoring a file git does not track', () => {
  assert.equal(runInRepo('cp /tmp/x/ib.bak untracked.ts').blocked, false);
  assert.equal(runInRepo('cp /tmp/x/ib.bak /tmp/somewhere/else.ts').blocked, false);
});

test('ALLOWS an ordinary copy that has nothing to do with backups', () => {
  assert.equal(runInRepo('cp /tmp/built.png tracked.ts').blocked, false);
});

// ---------------------------------------------------------------------------
// Guard 6 — a curl readiness poll that reads the exit code, not the HTTP status.
// Observed 2026-09-06: `curl -s .../health >/dev/null && break` broke out of the
// wait loop against a llama-server that answers 503 for the whole time it is
// loading a model, so four benchmark runs measured a server with nothing in it.
// ---------------------------------------------------------------------------

test('blocks a health poll whose success is curl exit code', () => {
  const { blocked, message } = run('curl -s --max-time 2 http://127.0.0.1:5000/health >/dev/null && break');
  assert.ok(blocked);
  assert.match(message, /exit code/i);
});

test('blocks it inside the wait loop shape that caused the incident', () => {
  assert.ok(run('for i in $(seq 1 90); do curl -s http://127.0.0.1:5000/health >/dev/null 2>&1 && break; sleep 2; done').blocked);
});

test('ALLOWS the two spellings the message recommends', () => {
  // -f may be clustered; if this regressed, the guard would fire on its own advice.
  assert.equal(run('curl -sf http://127.0.0.1:5000/health && break').blocked, false);
  assert.equal(run('curl --fail -s http://127.0.0.1:5000/healthz && go').blocked, false);
  assert.equal(run(`[ "$(curl -s -o /dev/null -w '%{http_code}' http://x/health)" = 200 ] && break`).blocked, false);
});

test('ALLOWS a health request whose result is not feeding a decision', () => {
  assert.equal(run('curl -s https://example.com/health').blocked, false);
  assert.equal(run('curl -s https://example.com/health | jq .').blocked, false);
});

test('ALLOWS a chained curl to an endpoint that is not a readiness check', () => {
  assert.equal(run('curl -s http://127.0.0.1:5000/models && echo listed').blocked, false);
});

// ---------------------------------------------------------------------------
// Guard 7 — an unquoted $VAR that only works if the shell word-splits it (zsh does not).
// Observed 2026-09-10/11 across three sessions: `kill $PIDS` signalled nothing while a
// check loop reported the rig stopped; `set -- $r` left a reviewer an empty diff;
// `set -- $spot` printed "0 differing px" for six screenshot spots that were never compared.
// ---------------------------------------------------------------------------

for (const cmd of [
  'kill $PIDS',
  'kill -9 $PIDS',
  'PIDS=$(pgrep node); kill $PIDS; echo stopped',
  'kill ${PIDS}',
  'set -- $r',
  'r="1 2 3"; set -- $r; echo $1',
  'for x in $LIST; do echo $x; done',
  'for spot in $SPOTS\ndo\n  echo $spot\ndone',
  // 2026-10-29: a command kept in a variable ran as one program name and printed nothing.
  'E="node scripts/shoot/explore.mjs"; $E start | grep picture',
  "E='node x.mjs'; N=$($E look | rg foo)",
]) {
  test(`blocks: ${cmd.replace(/\n/g, '⏎')}`, () => {
    const { blocked, message } = run(cmd);
    assert.equal(blocked, true, `should have blocked: ${cmd}`);
    assert.match(message, /zsh does NOT split/);
    assert.match(message, /\$\{=/, 'must name the explicit split');
  });
}

for (const cmd of [
  'kill ${=PIDS}',
  'kill $=PIDS',
  'set -- ${=r}',
  'for x in ${=LIST}; do echo $x; done',
  'kill "$PID"',
  'kill $(pgrep -f vite | rg -v pgrep)',
  'kill $!',
  'kill $$',
  'kill $1',
  'kill 1234',
  'kill -9 4321 5678',
  'for f in *.ts; do echo $f; done',
  'for i in $(seq 1 5); do echo $i; done',
  "bash -c 'kill $PIDS'",
  "bash -lc 'for x in $LIST; do echo $x; done'",
  'echo $PIDS',
  'set -e; set -- "$@"',
  "cat <<'EOF'\nkill $PIDS is the trap\nEOF",
  'E=node; $E x.mjs',
  'MSG="two words"; echo $MSG',
  'D="a b"; ls "$D"',
]) {
  test(`allows: ${cmd.replace(/\n/g, '⏎')}`, () => {
    assert.equal(run(cmd).blocked, false, `should have allowed: ${cmd}`);
  });
}

// ---------------------------------------------------------------------------
// Guard 8: package install/remove inside a hardlinked worktree (3rd occurrence 2026-10-07).
// ---------------------------------------------------------------------------
function runIn(command, cwd) {
  const r = spawnSync('python3', [HOOK], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd }),
    encoding: 'utf8', env: { ...process.env, GLOB_GUARD_PROC: NO_PROC },
  });
  return { blocked: r.status === 2, message: (r.stderr || '').trim() };
}
const WT = '/home/destin/youcoded-dev/worktrees/sessions/x/youcoded/desktop';
const SHARED = '/home/destin/youcoded-dev/youcoded/desktop';

for (const cmd of [
  'npm install pngjs', 'npm i pngjs', 'npm add pngjs', 'npm ci', 'npm uninstall pngjs',
  'npm rm pngjs', 'npm update', 'pnpm add pngjs', 'pnpm install', 'yarn add pngjs',
  'yarn install', 'cd .. && npm ci', 'cd /tmp && cd - && npm ci', 'cd /tmp; npm ci',
]) {
  test(`guard 8 blocks by cwd: ${cmd}`, () => {
    const { blocked, message } = runIn(cmd, WT);
    assert.equal(blocked, true, cmd);
    assert.match(message, /PITFALLS/);
    assert.match(message, /fill-missing-deps/);
    assert.match(message, /npm pack/);
  });
}
test('guard 8 blocks when the command names a worktree path', () => {
  assert.ok(runIn('npm install --prefix /home/destin/youcoded-dev/worktrees/sessions/x/youcoded/desktop pngjs', SHARED).blocked);
});
test('guard 8 blocks when the command cds into a worktree', () => {
  assert.ok(runIn('cd worktrees/sessions/x/youcoded/desktop && npm install pngjs', '/home/destin/youcoded-dev').blocked);
});
for (const cmd of [
  'npm run build', 'npm test', 'npx vitest', 'npm pack pngjs', 'npm install --dry-run pngjs',
  'npm install --package-lock-only', 'echo npm install', 'git log --oneline',
]) {
  test(`guard 8 allows in a worktree: ${cmd}`, () => {
    assert.equal(runIn(cmd, WT).blocked, false, cmd);
  });
}
test('guard 8 allows a fresh install that first cds to a scratch folder (card #19(h))', () => {
  assert.equal(runIn('cd /tmp/scratch/deps && npm ci', WT).blocked, false);
  assert.ok(runIn('cd /home/destin/youcoded-dev/worktrees/sessions/x/youcoded/desktop && npm ci', SHARED).blocked);
});
test('guard 8 allows npm install in the shared checkout', () => {
  assert.equal(runIn('npm install pngjs', SHARED).blocked, false);
});

// ---------------------------------------------------------------------------
// Guard 9 — `pgrep -f` feeding kill lists (and kills) the calling shell (2026-10-29).
// ---------------------------------------------------------------------------
for (const cmd of [
  'kill $(pgrep -f review-cards)',
  'P=$(pgrep -f "serve --no-build x" | head -5); [ -n "$P" ] && kill ${=P}',
  'kill -9 $(pgrep -af vite | awk \'{print $1}\')',
]) {
  test(`blocks: ${cmd}`, () => {
    const { blocked, message } = run(cmd);
    assert.equal(blocked, true, `should have blocked: ${cmd}`);
    assert.match(message, /rg -v pgrep/);
  });
}
for (const cmd of [
  'kill $(pgrep -f vite | rg -v pgrep)',
  "kill $(pgrep -f vite | grep -v 'pgrep')",
  'pgrep -af review-cards',
  'kill $(pgrep node)',
  'kill 1234',
]) {
  test(`allows: ${cmd}`, () => {
    assert.equal(run(cmd).blocked, false, `should have allowed: ${cmd}`);
  });
}

// ---------------------------------------------------------------------------
// Wait-loop note — never a block, only context for Claude (stdout JSON, exit 0)
// ---------------------------------------------------------------------------

/** The additionalContext the hook adds for `command`, or '' when it adds none. */
function note(command) {
  const r = spawnSync('python3', [HOOK], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command }, cwd: CWD }),
    encoding: 'utf8', env: { ...process.env, GLOB_GUARD_PROC: NO_PROC },
  });
  assert.equal(r.status, 0, 'a wait loop is never blocked');
  return r.stdout.trim() ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : '';
}

test('notes (does not block) the loop that ran 32 hours on 2026-11-03', () => {
  assert.match(note('cd /w; until rg -q "journeys:" scratch/v2.log 2>/dev/null && rg -q "pictures" scratch/v2.log; do sleep 10; done; tail -n 15 scratch/v2.log'), /no time limit/);
});

test('notes a multi-line while … sleep wait', () => {
  assert.notEqual(note('while ! test -f done.flag\ndo\n  sleep 2\ndone'), '');
});

test('adds no note when the loop is wrapped in timeout', () => {
  assert.equal(note("timeout 600 bash -c 'until rg -q ok log; do sleep 5; done'"), '');
});

test('adds no note when the loop counts or checks elapsed time', () => {
  assert.equal(note('for i in $(seq 30); do rg -q ok log && break; sleep 1; done'), '');
  assert.equal(note('until rg -q ok log || [ $SECONDS -gt 300 ]; do sleep 5; done'), '');
  assert.equal(note('n=0; while ! curl -s x; do n=$((n+1)); sleep 1; done'), '');
});

test('adds no note to ordinary commands or loops without sleep', () => {
  assert.equal(note('npm test'), '');
  assert.equal(note('while read l; do echo "$l"; done < f'), '');
});

// ---------------------------------------------------------------------------
// Guard 8b — a variable named after a zsh special array (`path` is PATH in zsh).
// 2026-12-10: `while IFS=$'\t' read -r n rule path; do gh …` failed 39 times "command not found".
// ---------------------------------------------------------------------------
for (const cmd of [
  "while IFS=$'\\t' read -r n rule path; do gh api x; done < f",
  'for path in a b; do ls; done',
  'path=/tmp/x; ls $path',
  'read -r status',
  "read -r -d '' path",
  'path+=(x)',
  'select path in a b; do :; done',
  'ls; for path in a; do :; done',
]) {
  test(`blocks zsh special var: ${cmd}`, () => {
    const { blocked, message } = run(cmd);
    assert.equal(blocked, true, `should have blocked: ${cmd}`);
    assert.match(message, /zsh special variable/);
  });
}
for (const cmd of [
  'while read -r n rule fpath2; do gh api x; done < f',
  'echo $PATH',
  'node -e "x.path=1"',
  'git log -- some/path',
  "bash -c 'for path in a b; do echo $path; done'",
  'cat file_path=1',
  'git commit -m "fix: for path in loops"',
  "rg 'for path in' .",
  'echo read path',
  'gh api repos/a/b/contents -f path=x -f ref=y',
  "curl 'http://x/?a=1&path=2'",
  'echo status=ok',
  "awk -F, '{ status=$2; print status}' f",
  'make path=x',
  'python3 -c "for path in paths: print(path)"',
  "node -e \"let path=require('path')\"",
  'export PYTHONPATH=x',
  'git status',
  'echo foo # then path=1',
]) {
  test(`allows: ${cmd}`, () => {
    const { blocked } = run(cmd);
    assert.equal(blocked, false, `should not block: ${cmd}`);
  });
}
