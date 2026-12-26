// The engine under `shoot` (and later `explore`): build the photo-only copy of the
// practice app, serve it on a free port, drive a pool of headless Chrome tabs.
// Nothing here is configured by the caller beyond "which checkout".
//
// Spec: docs/archive/specs/2026-09-24-shoot-and-explore.md → "The engine".
// Evidence for every choice below: docs/archive/investigations/2026-09-24-screenshot-infra-speed.md.
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { cpus, loadavg, tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHROME_FLAGS } from '../ui-review/cdp-helpers.mjs';
import { tryAcquireLock } from '../lib/lock.mjs';
import { yieldToUser } from '../lib/background-priority.mjs';

// Screenshot runs, click paths and explore sessions are background work: they step aside for the owner's apps (WHY in the module).
yieldToUser();

// SHOOT_SCALE=1.5 photographs at a screen's pixel density instead of 1×. WHY: Destin's
// laptop runs at 1.5×, where half-pixel offsets show that a 1× picture rounds away — a tag
// icon measured centred at 1× still looked off to him (2026-10-04), and a chip's bottom
// border clipped only at 1.5× (marketplace-detail-5#M5-3). The engine's own default stays 1
// (explore, journeys, recordings); `shoot` raises it for review pictures with setShotScale().
let SHOT_SCALE = Number(process.env.SHOOT_SCALE) > 0 ? Number(process.env.SHOOT_SCALE) : 1;
/** The pixel density of every tab opened after this call. */
export function setShotScale(n) { if (Number(n) > 0) SHOT_SCALE = Number(n); }
/** The density pictures are being taken at — written into shoot's manifest so a reader can turn
 *  its CSS-pixel boxes (a screen's panel) into picture pixels. */
export function shotScale() { return SHOT_SCALE; }

const HERE = dirname(fileURLToPath(import.meta.url));
const WORKSPACE = resolve(HERE, '..', '..');
const CACHE = join(tmpdir(), 'youcoded-shoot');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── Which checkout ──────────────────────────────────────────────────────────

/** A worktree name, branch, or path → the checkout folder holding desktop/. Same names run-workbench.sh takes. */
export function resolveCheckout(target) {
  if (target && existsSync(join(target, 'desktop'))) return resolve(target);
  // A workspace worktree's own folder (`.` from its root): its app checkout is youcoded/.
  // WHY: a fresh session tried `--after .` and got "no checkout matches" (2026-09-26).
  if (target && existsSync(join(target, 'youcoded', 'desktop'))) return resolve(target, 'youcoded');
  try {
    return execFileSync('bash', ['-c', 'source "$1/scripts/lib/resolve-checkout.sh"; resolve_youcoded_checkout "$2" "$1"', '_', WORKSPACE, target ?? ''], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  } catch (e) {
    throw new Error(`no youcoded checkout matches "${target}"\n${e.stderr ?? ''}`);
  }
}

// ─── The photo-only build ───────────────────────────────────────────────────

// A cheap fingerprint of everything that changes the build: every file's size and
// mtime under src/renderer and src/shared, plus the build config. WHY not git: an
// uncommitted edit must rebuild too, and a picture must never show stale code.
function fingerprint(desktop) {
  const h = createHash('sha1');
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const p = join(dir, name); const st = statSync(p);
      if (st.isDirectory()) walk(p); else h.update(`${p}:${st.size}:${st.mtimeMs}\n`);
    }
  };
  for (const d of ['src/renderer', 'src/shared']) if (existsSync(join(desktop, d))) walk(join(desktop, d));
  for (const f of ['vite.config.ts', 'package.json', 'package-lock.json']) {
    const p = join(desktop, f); if (existsSync(p)) { const st = statSync(p); h.update(`${p}:${st.size}:${st.mtimeMs}\n`); }
  }
  return h.digest('hex');
}

// How long a finished build may sit unused before a later build sweeps it. Far longer than any
// run (a full `shoot --check` under load is ~4 minutes); a run touches its build when it starts.
const BUILD_KEEP_MS = 6 * 3_600_000;

/** Removes old photo-only builds in `home` (and the pre-2026-10-12 single `dist` folder), never
 *  `current` and never one used within BUILD_KEEP_MS. Never throws. */
export function sweepOldBuilds(home, current) {
  for (const name of readdirSync(home)) {
    const p = join(home, name);
    if (p === current || !(name === 'dist' || name.startsWith('dist-'))) continue;
    try { if (Date.now() - statSync(p).mtimeMs > BUILD_KEEP_MS) rmSync(p, { recursive: true, force: true }); } catch { /* in use or gone */ }
  }
}

/** Builds (or reuses) the photo-only copy for a checkout. Returns its folder.
 *
 *  WHY a folder per build, never emptied (2026-10-12): several sessions shoot from ONE checkout.
 *  The build used to be one `dist` folder rebuilt in place with `--emptyOutDir`, so when one
 *  session's source edit triggered a rebuild, every other run serving that folder lost its files
 *  mid-run — under load its screens missed their marks ("its mark is not on the page") and one
 *  run crashed reading index.html. A build now goes to `dist-<fingerprint>`, written to a temporary
 *  name and renamed into place when complete, and is only swept hours after its last use. */
export async function ensureBuild(checkout, log = () => {}) {
  const desktop = join(checkout, 'desktop');
  const key = createHash('sha1').update(desktop).digest('hex').slice(0, 12);
  const home = join(CACHE, 'builds', key); mkdirSync(home, { recursive: true });
  const want = fingerprint(desktop);
  const dist = join(home, `dist-${createHash('sha1').update(want).digest('hex').slice(0, 12)}`);
  const ready = () => existsSync(join(dist, 'index.html'));
  const use = () => { try { const now = new Date(); utimesSync(dist, now, now); } catch { /* fine */ } return dist; };
  if (ready()) return use();

  // One build at a time per checkout: a second `shoot` waits instead of building the same thing twice.
  // WHY shared helper: a crashed builder's lock is now recognised by its dead pid instead of
  // being force-removed after 120s (which also stole the lock from a slow but live builder).
  // Ceiling 15 min covers a stuck-but-alive builder.
  let held;
  for (;; await sleep(200)) {
    held = tryAcquireLock(join(home, 'lock'), { maxAgeMs: 15 * 60_000 });
    if (held.acquired) break;
    if (ready()) return use();
  }
  try {
    // WHY re-check after taking the lock (2026-09-26): shoot --check and journeys start together
    // in verify.sh; the second waited for the first's build, then built again for nothing.
    if (ready()) return use();
    log(`building the photo-only copy of ${checkout}`);
    const t0 = Date.now();
    const vite = join(desktop, 'node_modules', 'vite', 'bin', 'vite.js');
    if (!existsSync(vite)) throw new Error(`${desktop}/node_modules is missing — run workspace-start for this checkout first`);
    // NODE_ENV and any VITE_* from the caller's shell are dropped: vitest's NODE_ENV=test
    // turns a build into a development build, and a stray VITE_ flag changes what ships.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('VITE_') && k !== 'NODE_ENV'));
    const tmp = `${dist}.tmp-${process.pid}`;
    rmSync(tmp, { recursive: true, force: true });
    await new Promise((res, rej) => {
      const p = spawn(process.execPath, [vite, 'build', '--outDir', tmp, '--emptyOutDir', '--logLevel', 'error'], { cwd: desktop, env: { ...env, VITE_WORKBENCH: '1', VITE_SHOOT: '1' }, stdio: ['ignore', 'ignore', 'pipe'] });
      let err = ''; p.stderr.on('data', (d) => { err += d; });
      const timer = setTimeout(() => { p.kill(); rej(new Error('build took over 3 minutes')); }, 180_000);
      p.on('close', (code) => { clearTimeout(timer); code === 0 ? res() : rej(new Error(`build failed:\n${err.slice(-2000)}`)); });
    });
    renameSync(tmp, dist);   // complete or absent — a reader never sees a half-written build
    log(`built in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    sweepOldBuilds(home, dist);
    return use();
  } finally { held.release(); }
}

// ─── Serving it ─────────────────────────────────────────────────────────────

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.jsonl': 'application/json' };

/** Serves a folder on a port the computer picks. WHY: fixed ports collided between sessions. */
export function serve(dist) {
  const server = createServer((req, res) => {
    // WHY the catch: a file that vanished under the server (a build swept or rebuilt by another
    // session) threw out of this handler and took the whole run down. It is an error answer now.
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let file = resolve(dist, '.' + (path === '/' ? '/index.html' : path));
      if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) file = join(dist, 'index.html');
      const body = readFileSync(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=3600' });
      res.end(body);
    } catch (e) {
      res.writeHead(500, { 'content-type': 'text/plain' });
      res.end(`shoot could not read the file: ${e.message}`);
    }
  });
  return new Promise((res) => server.listen(0, '127.0.0.1', () => res({ port: server.address().port, close: () => server.close() })));
}

// ─── Leftovers ──────────────────────────────────────────────────────────────

const PIDS = join(CACHE, 'pids');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };

/**
 * Stops browsers a crashed run left behind. Each run records its Chrome pids and
 * profile folders; a record whose owner is gone is swept. A pid is only signalled
 * if its command line still names that profile, so a reused pid is never touched.
 */
export function sweepLeftovers() {
  mkdirSync(PIDS, { recursive: true });
  for (const f of readdirSync(PIDS)) {
    let rec; try { rec = JSON.parse(readFileSync(join(PIDS, f), 'utf8')); } catch { rmSync(join(PIDS, f), { force: true }); continue; }
    if (alive(rec.owner)) continue;
    for (const { pid, profile } of rec.browsers ?? []) {
      let cmd = ''; try { cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8'); } catch { /* gone */ }
      if (cmd.includes(profile)) { try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ } }
      rmSync(profile, { recursive: true, force: true });
    }
    rmSync(join(PIDS, f), { force: true });
  }
}

// ─── Browsers ───────────────────────────────────────────────────────────────

/** How many browsers and tabs, from the core count — not a setting. Measured: 8×2 on 32 threads left the machine ~half free. */
export function poolSize(jobs) {
  const cores = cpus().length;
  const browsers = Math.max(1, Math.min(8, Math.floor(cores / 4)));
  const tabs = Math.max(1, Math.min(jobs, browsers * 2));
  return { browsers: Math.min(browsers, tabs), tabs };
}

/** Waits while the computer is busier than 85% (load average vs cores), up to 10 s. */
export async function backOff() {
  const cores = cpus().length;
  for (let t0 = Date.now(); loadavg()[0] / cores > 0.85 && Date.now() - t0 < 10_000;) await sleep(250);
}

/**
 * Browser parts a picture never uses, switched off to save memory. WHY (2026-12-09): measured on a full
 * `shoot --check` (722 screens, 8 browsers), these flags plus the per-screen collection in runQueue took
 * the run's peak from 12.0 GB to 9.4 GB at the same speed, pictures within run-to-run noise. Each item is
 * a background service or helper process: extensions, component and other background downloads, sync,
 * first-run setup, the separate audio process (sound still plays in-page, muted), and the spare page
 * process Chrome keeps warm for the next tab. Nothing here changes how a page draws. Every engine launch
 * gets them, so `explore`, `record` and `embed-posters` too: none of those captures or checks sound (checked
 * 2026-12-09), so muting costs nothing there; a future tool that records audio must drop `--mute-audio`.
 */
const LEAN_FLAGS = [
  '--disable-extensions', '--disable-component-update', '--disable-background-networking', '--disable-sync',
  '--no-first-run', '--disable-default-apps', '--mute-audio',
  '--disable-features=SpareRendererForSitePerProcess,AudioServiceOutOfProcess,MediaRouter,OptimizationHints,Translate',
];

async function launchBrowser(width, height, record) {
  const profile = mkdtempSync(join(tmpdir(), 'youcoded-shoot-'));
  // Port 0 = Chrome picks a free debugging port and writes it to DevToolsActivePort.
  // The real density matches the one each tab emulates (prepare → deviceScaleFactor): see
  // CHROME_FLAGS' `scale` for the misplaced pointer event a mismatch caused.
  const proc = spawn('google-chrome-stable', [...LEAN_FLAGS, ...CHROME_FLAGS(width, height, 0, profile, SHOT_SCALE)], { stdio: 'ignore' });
  record.browsers.push({ pid: proc.pid, profile }); record.save();
  let port = 0;
  for (let i = 0; i < 100 && !port; i++) {
    try { port = Number(readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch { await sleep(100); }
  }
  if (!port) { proc.kill('SIGKILL'); throw new Error('Chrome did not start within 10 s'); }
  const conn = await connect(port);
  // Close every page one of our tabs opens (window.open, a target=_blank link). WHY (2026-10-07):
  // a screen opened github.com/login in a real window; it became the front tab of our tab's
  // window, our page went `hidden`, and a hidden page runs no requestAnimationFrame — every later
  // screen on that tab hung 20 s in the app's open step (0 frames, timers ticking). Under
  // verify's load this failed shoot --check on 4–5 random screens a run. Pictures never need a
  // second window, and closing it also keeps the run off the network. Engine-launched browsers
  // only: an attached dev window (attachPage) is a real app and keeps its windows.
  conn.onEvent((m) => {
    const t = m.method === 'Target.targetCreated' ? m.params.targetInfo : null;
    if (t && t.type === 'page' && t.openerId) {
      // Say so (small-fixes-1): a screen that opens a page is a bug at its source — the practice
      // app should never open one — and a silent close hid which screen did it.
      console.error(`[shoot] closed a page a screen opened: ${t.url || '(no address yet)'}`);
      conn.send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
    }
  });
  await conn.send('Target.setDiscoverTargets', { discover: true });
  // WHY the catch: Chrome's helper processes outlive the SIGKILL by a beat and
  // keep writing into the profile, so its removal can throw ENOTEMPTY. That
  // failed a green run of explore.test.mjs on CI (2026-10-01, youcoded-dev#225).
  // A leftover temp profile is harmless; a cleanup must never fail the caller.
  return { ...conn, close: () => {
    conn.close(); proc.kill('SIGKILL');
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* left in tmp */ }
  } };
}

/** One DevTools connection to a browser's debugging port: `send` with a time limit, per-tab event routing. */
async function connect(port) {
  const ver = await (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(5000) })).json();
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('could not connect to Chrome')); });
  let id = 0; const pending = new Map(); const sessions = new Map(); const browserEvents = new Set();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
    // WHY the typeof check (code scanning, 2026-11-11): the id comes off the wire; only a handler this file registered is ever called.
    if (m.sessionId) { const handler = sessions.get(m.sessionId); if (typeof handler === 'function') handler(m); }
    else if (m.method) for (const f of browserEvents) f(m);
  };
  // WHY every command has a time limit: without one a single stuck page hung a whole
  // run forever (3 screens in the prototype; 16 of 303 jobs in the 9/23 sweep).
  const send = (method, params = {}, sessionId, ms = 15_000) => new Promise((res, rej) => {
    const i = ++id;
    const timer = setTimeout(() => { pending.delete(i); rej(new Error(`${method} timed out after ${ms / 1000}s`)); }, ms);
    pending.set(i, { res: (v) => { clearTimeout(timer); res(v); }, rej: (e) => { clearTimeout(timer); rej(e); } });
    ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  return { send, sessions, onEvent: (f) => browserEvents.add(f), close: () => { try { ws.close(); } catch { /* gone */ } } };
}

// "Still": no fetch in flight, no finite animation running, every image on the page finished
// loading, two frames painted — capped. WHY images: theme cards drew blank when a picture was
// taken before their previews arrived — the run-to-run differences the investigation measured.
// WHY __shootHoldUntil (2026-10-05 review F1): a page can declare "my first answer is still coming,
// wait for it" (the workbench's Home page holds its first picture up to 8 s). The cap used to end the
// wait at 3 s regardless, so a slow machine still shot "Loading your rooms…". While the page's
// deadline (a performance.now() time) is ahead, the cap does not end the wait; the deadline is the cap.
export const STILL = (cap) => `new Promise((res) => { const t0 = performance.now(); const tick = () => {
  const busy = document.getAnimations().some((a) => a.playState === 'running' && isFinite(a.effect?.getComputedTiming?.().endTime ?? Infinity))
    || [...document.images].some((i) => !i.complete);
  if ((!busy && (window.__shootInflight | 0) === 0) || (performance.now() - t0 > ${cap} && !(window.__shootHoldUntil > performance.now()))) requestAnimationFrame(() => requestAnimationFrame(() => res(Math.round(performance.now() - t0))));
  else setTimeout(tick, 16); }; tick(); })`;
const INFLIGHT = `(() => { if (window.__shootInflight !== undefined) return; window.__shootInflight = 0;
  const f = window.fetch; window.fetch = function (...a) { window.__shootInflight++; return f.apply(this, a).finally(() => window.__shootInflight--); }; })();`;

// One tab on a connected browser, attached to `targetId`. `ownContext` is the tab's private
// browser context when the engine made it (closed with the tab); an attached dev window has none.
async function makeTab(b, targetId) {
  const { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: true });
  let errors = []; const listeners = new Set();
  b.sessions.set(sessionId, (m) => {
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text ?? '?');
    // WHY (2026-10-30 security audit F4): the app page now carries a Content-Security-Policy; a screen that needs something the policy
    // refuses logs a browser message, not an exception, so it would never reach the PAGE ERROR list. Surface it there.
    if (m.method === 'Log.entryAdded' && /Content Security Policy/i.test(m.params?.entry?.text ?? '')) errors.push(`CSP: ${m.params.entry.text}`.slice(0, 400));
    // WHY (2026-12-13, chat#tooltip-session-files "Page.navigate timed out after 15s", twice in verify, fine alone): the Office/file
    // editor screens that type into a file (a-chatview#edit-typed) leave an unsaved-changes guard on the page (a beforeunload handler,
    // ActiveArtifactView). A tab is reused, so whichever screen that tab took NEXT navigated away from it, Chrome raised "Leave site?",
    // and Page.navigate waited on a dialog nobody answers. Only the screen after an editing one failed, so it looked random. Nothing
    // here is a person to ask and the work is thrown away anyway: accept it, only for this one kind of dialog.
    if (m.method === 'Page.javascriptDialogOpening' && m.params?.type === 'beforeunload') {
      b.send('Page.handleJavaScriptDialog', { accept: true }, sessionId, 5_000).catch(() => {});
    }
    for (const f of listeners) f(m);
  });
  const send = (method, params, ms) => b.send(method, params, sessionId, ms);
  await send('Runtime.enable'); await send('Page.enable'); await send('Log.enable').catch(() => {});
  await send('Page.addScriptToEvaluateOnNewDocument', { source: INFLIGHT });
  await send('Runtime.evaluate', { expression: INFLIGHT }).catch(() => {});
  const evaluate = async (expression, ms) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, ms);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result?.value;
  };
  let themeScript = null; let size = '';
  return {
    send, evaluate,
    // WHY (2026-10-21): record.mjs must reach a sandboxed page's iframe, which Chrome runs as its own
    // target; its session can only be addressed through the browser connection and this tab's session.
    browser: b, sessionId,
    /** Every protocol event for this tab (console messages, navigations…). Returns an unsubscribe. */
    on: (f) => { listeners.add(f); return () => listeners.delete(f); },
    // WHY cap + 35 s (2026-11-18): a page's hold (__shootHoldUntil) can extend the wait up to 30 s past the cap; the old
    // cap + 5 s command limit gave up first, returned -1 and let the picture be taken while the page was still loading.
    still: (cap) => evaluate(STILL(cap), cap + 35_000).catch(() => -1),
    takeErrors: () => { const e = errors; errors = []; return [...new Set(e)].slice(0, 5); },
    /** `reducedEffects`: turn on the app's own Reduce visual effects setting (its localStorage key)
     *  before the page loads — journeys only; pictures leave it alone so they keep showing the glass. */
    async prepare({ theme, width: w, height: h, reducedEffects = false }) {
      // WHY (first-draw-stability under load): SHOOT_CPU_THROTTLE=N slows only THIS page N times, to reproduce a busy machine deterministically.
      if (process.env.SHOOT_CPU_THROTTLE) await send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SHOOT_CPU_THROTTLE) });
      // WHY size is forgotten first (2026-11-26): a size change that times out can still land later; remembering the old size
      // then skipped the next change and shot screens at the wrong size. Forgotten, the next screen always sets it again.
      if (`${w}x${h}` !== size) { size = ''; await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: SHOT_SCALE, mobile: false }); size = `${w}x${h}`; }
      // WHY (2026-11-11): a tab is reused from screen to screen and the app remembers, per tab, which chat it was on
      // (desktop-place.ts, card #146). A screen that opened another chat left the next screens in this tab on that
      // chat: 9 file and project screens went "no opener registered" in the full check and passed alone. Each screen
      // starts with that one memory emptied, once, here (not on every load: a journey may reload on purpose).
      // Only that one key: emptying everything made two different screens draw the same picture (chat = dev/toast#none).
      // WHY the status bar's widget choices too (2026-12-01): the workbench's statusbar-* screens switch every widget on
      // and save that; the next screens in the same tab then drew those switches on. Which tab a screen lands in varies
      // by run, so "Status bar widgets" on a phone read as changed since the release (three switches on vs off) when
      // nothing had changed. The statusbar-* screens set it again themselves on load.
      await evaluate(`try{sessionStorage.removeItem('youcoded-desktop-place');localStorage.removeItem('youcoded-statusbar-widgets')}catch{}`, 5000).catch(() => {});
      if (themeScript) await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: themeScript });
      const effects = reducedEffects ? `localStorage.setItem('youcoded-reduced-effects','1');` : '';
      themeScript = (await send('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('youcoded-theme',${JSON.stringify(theme)});${effects}}catch{}` })).identifier;
    },
    navigate: (url) => send('Page.navigate', { url }),
    png: async (params = {}) => Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...params }, 30_000)).data, 'base64'),
    detach: () => { b.sessions.delete(sessionId); return b.send('Target.detachFromTarget', { sessionId }).catch(() => {}); },
  };
}

// A new tab in its own private browser context — like a separate private window.
async function privateTab(b) {
  const { browserContextId } = await b.send('Target.createBrowserContext', { disposeOnDetach: true });
  const { targetId } = await b.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const tab = await makeTab(b, targetId);
  // WHY `fresh` (what-changed v1.3.4 run, 2026-11-26): see runQueue — a tab whose page stopped answering is swapped for a new one.
  return { ...tab, close: () => b.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {}), fresh: () => privateTab(b) };
}

// Browsers this process started and has not closed: stopped when it ends, however it ends.
// WHY (2026-12-19): a check cut off by a timeout left its 8 browsers running until some later run swept them.
const open = new Set(); let cleanupInstalled = false;
function stopBrowsersOnExit(record) {
  open.add(record);
  if (cleanupInstalled) return; cleanupInstalled = true;
  process.on('exit', () => { for (const r of open) if (existsSync(r.file)) for (const { pid, profile } of r.browsers) { try { if (readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(profile)) process.kill(pid, 'SIGKILL'); } catch { /* gone */ } } });
  // Node skips 'exit' when a signal ends it by default, so turn the signals into an ordinary exit.
  for (const [sig, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.once(sig, () => process.exit(code));
}

function pidRecord() {
  sweepLeftovers();
  const recFile = join(PIDS, `${process.pid}.json`);
  const record = { owner: process.pid, browsers: [], file: recFile, save() { writeFileSync(recFile, JSON.stringify({ owner: this.owner, browsers: this.browsers })); } };
  stopBrowsersOnExit(record);
  return record;
}

/**
 * A pool of tabs across a few browsers. Every tab is its own browser context — like a
 * separate private window — so saved settings (the theme above all) never leak
 * between tabs that load the same address.
 */
export async function openPool({ tabs, browsers, width = 1440, height = 900 }) {
  const record = pidRecord();
  const bs = await Promise.all(Array.from({ length: browsers }, () => launchBrowser(width, height, record)));
  const pool = await Promise.all(Array.from({ length: tabs }, (_, i) => privateTab(bs[i % bs.length])));
  return {
    tabs: pool,
    close() { for (const b of bs) b.close(); open.delete(record); rmSync(record.file, { force: true }); },
  };
}

/** One browser that hands out fresh private tabs on request — `explore` starts over with a new one on `back`. */
export async function openBrowser({ width = 1440, height = 900 } = {}) {
  const record = pidRecord();
  const b = await launchBrowser(width, height, record);
  return { newTab: () => privateTab(b), close() { b.close(); rmSync(record.file, { force: true }); } };
}

/**
 * The dev window `run-dev.sh` started from `checkout`, from the marker it leaves in
 * desktop/.dev-instances/. It is the ONLY way to a real app: the marker must name a live
 * run-dev.sh process. Destin's installed app is never started by run-dev.sh, so it never
 * has one. Throws, naming the command to start one, when none qualifies.
 */
export function findDevWindow(checkout) {
  const dir = join(checkout, 'desktop', '.dev-instances');
  for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => x.endsWith('.json')) : []) {
    let m; try { m = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch { continue; }
    if (!m.pid || !alive(m.pid) || !m.devtoolsPort || !m.vitePort) continue;
    // WHY: several sessions can run dev windows from one checkout (offsets 170/180/190...); YC_DEV_OFFSET picks the one
    // that is yours instead of whichever marker sorts first.
    if (process.env.YC_DEV_OFFSET && String(m.offset) !== process.env.YC_DEV_OFFSET) continue;
    let cmd = null; try { cmd = readFileSync(`/proc/${m.pid}/cmdline`, 'utf8'); } catch { /* no /proc (Windows): the live pid is the check */ }
    if (cmd !== null && !cmd.includes('run-dev.sh')) continue;
    return m;
  }
  // run-dev.sh takes a branch or worktree name, not a path.
  let branch = checkout; try { branch = execFileSync('git', ['-C', checkout, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* the path it is */ }
  throw new Error(`no dev window is running from ${checkout} — start one with: bash scripts/run-dev.sh ${branch} --label "<what you test>" (explore attaches only to a window run-dev.sh started)`);
}

/**
 * Attaches to the page of an already-running isolated dev app on `port`, whose address
 * starts with `urlPrefix`. Nothing is launched and nothing is closed: `close` only detaches.
 * The caller must have proved the port belongs to a dev app (explore's marker check).
 */
export async function attachPage(port, urlPrefix) {
  const b = await connect(port);
  const { targetInfos } = await b.send('Target.getTargets');
  // The main window's address EXACTLY: the buddy floater is its own page at the same
  // address plus `?mode=buddy-mascot`, and a starts-with match could pick it.
  const pages = targetInfos.filter((t) => t.type === 'page');
  const page = pages.find((t) => t.url === `${urlPrefix}/` || t.url === urlPrefix) ?? pages.find((t) => t.url.startsWith(urlPrefix) && !t.url.includes('mode='));
  if (!page) { b.close(); throw new Error(`no window at ${urlPrefix} on port ${port}`); }
  const tab = await makeTab(b, page.targetId);
  return { ...tab, close: async () => { await tab.detach(); b.close(); } };
}

/** Runs `work(tab, job)` over every job with the pool's tabs, backing off when the computer is busy. */
export async function runQueue(pool, jobs, work) {
  const queue = [...jobs]; const results = [];
  await Promise.all(pool.tabs.map(async (tab) => {
    while (queue.length) {
      const job = queue.shift(); await backOff();
      const r = await work(tab, job); results.push(r);
      // WHY (what-changed v1.3.4 run, 2026-11-26): one page that stopped answering (an old release opening an Office
      // file) left its tab dead, and every later screen that tab took failed too — "timed out", then "Script not found"
      // for good, because the half-finished theme change could not be undone. 288 of 1,084 release pictures were lost
      // that way. A tab that gave either answer is thrown away and a new private one takes the next screen.
      if (tab.fresh && /timed out after \d+s|Script not found/.test(String(r?.reason ?? ''))) {
        try { const next = await tab.fresh(); tab.close(); tab = next; } catch { /* the browser itself is gone: keep the tab, the failures say so */ }
      }
      // WHY (2026-12-09): a tab is reused for many screens, and its page process grew to ~700 MB because
      // the engine rarely collects while the computer has memory to spare. Collecting between screens
      // frees what the last screen left behind (alone: 12.0 → 10.8 GB peak per `shoot --check`). Best
      // effort: a tab that cannot collect just carries on, after 5 s at most (not send's 15 s default),
      // so a stalled tab does not add a long wait after every one of its screens.
      await tab.send('HeapProfiler.collectGarbage', undefined, 5_000).catch(() => {});
    }
  }));
  return results;
}
