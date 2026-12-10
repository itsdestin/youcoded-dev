#!/usr/bin/env node
// Headless boot check for the UI Workbench.
//
// WHY THIS EXISTS: on 2026-07-29 the full desktop suite (3958 tests) and
// `tsc --noEmit` were both green while the workbench crashed at boot with
// "window.claude?.getIncognito is not a function". Unit tests assert the mock's
// channels in isolation; nothing asserted that the REAL app can actually mount
// against it. This script does, and it found three separate boot-breakers in a
// row (a bare top-level callable, a subscription registrar returning a Promise,
// and firstRun's `[]` routing the app into the onboarding wizard).
//
// Run it after ANY change to the mock shim, and before claiming the workbench
// works. It is not a substitute for Destin's visual pass — it proves the app
// mounts without errors, not that it looks right.
//
// KNOWN BLIND SPOT, measured rather than assumed: this only exercises MOUNT.
// Re-introducing the `on[A-Z]` registrar bug (a Promise where React expects an
// effect cleanup) does NOT fail this script, because a Promise-as-cleanup only
// throws when something UNMOUNTS and a static page load never does. That class
// is not tested (the proxy tests were dropped with the other preview-tool tests, 2026-12-10). Treat the two
// as complementary: unit tests pin channel SHAPES, this pins that the real app
// can mount against them at all.
//
// Usage:
//   bash scripts/run-workbench.sh <worktree>          # in another terminal
//   node scripts/workbench-boot-check.mjs [port]      # default 5233
//
// Requires a Chrome/Chromium binary; it launches its own headless instance on a
// scratch profile and cleans it up.
//
// FALSE-GREEN THIS SCRIPT USED TO HAVE (fixed 2026-09-02): with NOTHING serving
// the port, Chrome rendered its own net::ERR_CONNECTION_REFUSED page for every
// route. That page has no "failed to start" text, no #boot spinner and throws no
// exception -- so all sixteen routes printed `ok` and the script exited 0 saying
// "All 16 workbench routes mount cleanly". CLAUDE.md tells every session to trust
// this check, so a dead server read as a passing app. Three things now have to be
// true before a route counts as ok, and each is asserted separately so the failure
// says which one broke:
//   1. a preflight HTTP request to the workbench port succeeds (else exit 2);
//   2. the navigation itself resolved -- CDP reports no `errorText`, and the main
//      document response was not 4xx/5xx;
//   3. #root is present in the DOM. index.html ships #root inline, so its absence
//      means the bytes we loaded were not the workbench at all.

import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = process.argv[2] ?? '5233';
// One Chrome debugging port per workbench port: two sessions running boot checks
// against different worktrees (5233 and 5243, 2026-08-25) shared 9977, the second
// attached to the first's Chrome and hung for 40 minutes. Override with
// BOOT_CHECK_CDP_PORT if a port is taken.
const CDP_PORT = Number(process.env.BOOT_CHECK_CDP_PORT ?? 9977 + (Number(PORT) - 5173));
// A boot check that cannot finish is a failure, not a wait: cap the whole run.
setTimeout(() => { console.error('boot-check: timed out after 4 minutes'); process.exit(1); }, 240000).unref();
const BASE = `http://127.0.0.1:${PORT}/?mode=workbench`;

// Every surface the workbench can show. A boot failure in any one of them is a
// failure — `default` alone would have missed the firstRun crash on a machine
// where the mock happened to resolve differently.
const ROUTES = [
  ['parent frame (toolbar)', ''],
  ['app · default', '&child=1&scenario=default'],
  ['app · empty', '&child=1&scenario=empty'],
  ['app · no-providers', '&child=1&scenario=no-providers'],
  ['app · refused', '&child=1&scenario=refused'],
  ['app · stress', '&child=1&scenario=stress'],
  // Landing-page embed (scenario=site): the state the site's live demo boots
  // into. Own route so a broken embed fails here, not silently on the live page.
  ['app · scenario=site', '&child=1&scenario=site'],
  ['tool gallery', '&child=1&view=tools'],
  ['comparisons', '&child=1&view=compare'],
  // One authored candidate on its own, with no chrome — what a review deck's LIVE panes
  // embed. The INDEX (no ?surface) rather than a named candidate, so this guard cannot rot
  // when a candidate is renamed; it is also the browse page and the unknown-name error page.
  ['live candidate index', '&child=1&view=live'],
  ['assistant settings', '&child=1&view=assistant-final'],
  // Attachment-chip design mock-ups (three candidates over eleven sample
  // files). A standalone surface, so it needs its own route to be mount-checked.
  ['attachment chip mock-ups', '&child=1&view=attachments'],
  ['session status pills', '&child=1&view=session-pills'],
  // WHY: the phone 'Can't reach your computer' strip mock-up (app PR #756) is a view like the others; the every-view-has-a-route guard
  // (workbench-boot-check.test.mjs) failed on master until it was listed.
  ['unreachable strip mock-ups', '&child=1&view=unreachable-strip'],
  // The three buddy mock-ups (renderer/index.tsx `__view === 'buddy-*'`). WHY (card #18(i)):
  // they were added to the app's view switch without a route here, so three of the eight
  // `view=` surfaces had no boot guard. scripts/workbench-boot-check.test.mjs now fails if a
  // `__view === '…'` value is ever missing from this list.
  ['buddy group', '&child=1&view=buddy-group'],
  ['buddy chat window', '&child=1&view=buddy-chat'],
  ['buddy new-session screens', '&child=1&view=buddy-session'],
  // The parked-turn opt-in (toolbar "Stalled turn" toggle → ?stalled=1). It
  // replays the fixture's `{"type":"stalled"}` line, which is the ONLY way the
  // red "Provider may have stalled" card, its live count-up timer and its
  // Retry/Stop buttons render in the workbench. Off by default (see
  // fixture-loader.ts), so without a route here that whole surface — a
  // component with a setInterval and two IPC-firing buttons — had no standing
  // boot guard at all. Two routes because the toolbar itself renders the
  // toggle: the parent frame proves the control mounts, the child proves the
  // card it summons does.
  ['parent frame · stalled toggle on', '&stalled=1'],
  ['app · default + stalled turn', '&child=1&scenario=default&stalled=1'],
  // `?firstRun=<STEP>` (mock-shim.ts) renders the onboarding wizard, which no
  // click can reach once setup is complete. Added 2026-08-25 with the UI-review
  // rig so the wizard is a standing route rather than a surface nobody sees.
  ['app · first-run wizard', '&child=1&scenario=default&firstRun=AUTHENTICATE'],
];

// A dead port is the failure mode this script exists to catch and used to miss.
// Prove something answers HTTP before spending two minutes rendering Chrome's
// error page sixteen times.
async function preflight() {
  let last = null;
  for (let i = 0; i < 3; i += 1) {
    try {
      const res = await fetch(BASE, { method: 'GET' });
      if (res.ok) return;
      last = `HTTP ${res.status}`;
    } catch (err) {
      last = err?.cause?.code ?? err?.message ?? String(err);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  console.error(`boot-check: nothing is serving the workbench on port ${PORT} (${last}).`);
  console.error('           Start it first:  bash scripts/run-workbench.sh <worktree>');
  console.error('           Refusing to report routes as passing against a dead port.');
  process.exit(2);
}

await preflight();

const CHROME = ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser'];

function findChrome() {
  for (const bin of CHROME) {
    const { status } = spawnSync('which', [bin], { stdio: 'ignore' });
    if (status === 0) return bin;
  }
  return null;
}

const chrome = findChrome();
if (!chrome) {
  console.error('No Chrome/Chromium binary found (tried: ' + CHROME.join(', ') + ')');
  process.exit(2);
}

const profile = mkdtempSync(join(tmpdir(), 'workbench-boot-'));
const proc = spawn(chrome, [
  '--headless', '--disable-gpu', '--no-sandbox',
  `--remote-debugging-port=${CDP_PORT}`,
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: 'ignore' });

const cleanup = () => {
  proc.kill();
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* best effort */ }
};
process.on('exit', cleanup);

async function waitForCdp() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
      if (res.ok) return;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Chrome DevTools endpoint never came up');
}

async function checkRoute(url) {
  const target = await (await fetch(
    `http://127.0.0.1:${CDP_PORT}/json/new?about:blank`, { method: 'PUT' },
  )).json();

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  let id = 0;
  const pending = new Map();
  const errors = [];
  // Main-document HTTP status, filled in by Network.responseReceived. A Vite dev
  // server that is up but has lost the entry (404) or blown up (500) is a boot
  // failure we used to render as `ok` -- the error body simply has no #boot.
  let docStatus = null;
  let netFailure = null;
  const send = (method, params = {}) => new Promise((res) => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });

  await new Promise((r) => { ws.onopen = r; });
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data.toString());
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); return; }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(msg.params.exceptionDetails?.exception?.description
        ?? msg.params.exceptionDetails?.text ?? 'unknown exception');
    }
    // Only the top-level document decides pass/fail here; a 404 on some optional
    // asset is not a boot failure, and Runtime.exceptionThrown already covers a
    // missing module.
    if (msg.method === 'Network.responseReceived' && msg.params.type === 'Document'
        && docStatus === null) {
      docStatus = msg.params.response.status;
    }
    if (msg.method === 'Network.loadingFailed' && msg.params.type === 'Document'
        && !netFailure) {
      netFailure = msg.params.errorText ?? 'document load failed';
    }
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  // Page.navigate's OWN result carries errorText when the navigation never
  // resolved (connection refused, DNS failure, bad scheme). This is the single
  // strongest signal that the port is dead, and it was previously discarded.
  const nav = await send('Page.navigate', { url });
  const navError = nav?.errorText ?? null;
  // Long enough for the 3s firstRun timeout and the classifier's first tick.
  await new Promise((r) => setTimeout(r, 6000));

  const probe = await send('Runtime.evaluate', {
    expression: `JSON.stringify({
      failedToStart: document.body.innerText.includes('failed to start'),
      message: document.body.innerText.slice(0, 200),
      stillBooting: !!document.getElementById('boot'),
      hasRoot: !!document.getElementById('root'),
    })`,
    returnByValue: true,
  });

  ws.close();
  await fetch(`http://127.0.0.1:${CDP_PORT}/json/close/${target.id}`);
  // A throw inside Runtime.evaluate (or a page we could not reach at all) must not
  // read as "every assertion passed" -- default hasRoot to false, not undefined.
  const dom = { hasRoot: false, ...JSON.parse(probe?.result?.value ?? '{}') };
  return { ...dom, errors, navError, netFailure, docStatus };
}

await waitForCdp();

let failed = 0;
for (const [label, query] of ROUTES) {
  const r = await checkRoute(BASE + query);
  // `stillBooting` catches the case the error boundary never runs because the
  // module graph failed to load at all — the #boot spinner is still in the DOM.
  // The navigation/#root assertions catch the case we never loaded the workbench
  // at all, which every one of these routes used to report as `ok`.
  const httpBad = typeof r.docStatus === 'number' && r.docStatus >= 400;
  const bad = r.navError || r.netFailure || httpBad || !r.hasRoot
    || r.failedToStart || r.stillBooting || r.errors.length > 0;
  if (bad) {
    failed += 1;
    console.log(`FAIL  ${label}`);
    if (r.navError) console.log(`      navigation failed: ${r.navError}`);
    if (r.netFailure) console.log(`      document did not load: ${r.netFailure}`);
    if (httpBad) console.log(`      server answered HTTP ${r.docStatus} for the page`);
    if (!r.hasRoot) console.log('      #root is not in the DOM — this page is not the workbench');
    if (r.failedToStart) console.log(`      error boundary: ${r.message.replace(/\n/g, ' | ')}`);
    if (r.stillBooting) console.log('      never mounted (boot spinner still present)');
    for (const e of [...new Set(r.errors)].slice(0, 5)) {
      console.log(`      ${e.split('\n')[0]}`);
    }
  } else {
    console.log(`ok    ${label}`);
  }
}

console.log(failed === 0
  ? `\nAll ${ROUTES.length} workbench routes mount cleanly.`
  : `\n${failed}/${ROUTES.length} routes failed.`);
process.exit(failed === 0 ? 0 : 1);
