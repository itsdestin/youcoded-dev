#!/usr/bin/env node
// manage.mjs — the live management page: every work card, and the tick-box bulk edits, saved without a chat.
//
// WHY (Destin, 2026-10-15/16): "build the real page" — the approved management page
// (drawn by pages/work-board/renderer/, all three tabs; designed in docs/archive/design/2026-10-12-management-surface/)
// with Today read from cards/.
// Bulk edit is in v1 by his call ("you should build the bulk edit into v1"): tick items, then Combine,
// Move to stage or Delete. Edits go through cards.mjs (all-or-nothing, rules checked), then are committed
// and pushed so nothing lives only on this computer.
//
// Usage:
//   node scripts/manage.mjs [--root <dir>] [--port 0] [--no-git] [--changes <what-changed run>]
//     (no --changes) the Screens tab follows scratch/what-changed/latest, the nightly comparison, refreshed in the background
//               when the board is opened; --no-latest turns that off
//     --changes the Screens tab shows that run's pictures and what changed since its release (the run is first
//               prepared by pages/work-board/renderer/make_changes.py, which writes <run>/board/)
//     --root    the checkout whose cards/ to show and edit; defaults to the git checkout you are IN
//     --no-git  edit files only; no pull, commit or push (tests, trying it out)
//   Prints "[manage] http://127.0.0.1:<port>/" — open that. Stops with Ctrl+C.
//
// API (JSON): GET /api/cards · POST /api/stage {ids, stage} · POST /api/delete {ids}
//             POST /api/combine {ids, keep, title?}
// Tests: node --test scripts/manage.test.mjs

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';
import { releaseFacts } from './release-view.mjs';
import { loadLines } from './release-lines.mjs';
import { latestRun, refreshLatest, statusFile } from './screens-latest.mjs';
import { checkFacts, CHECK_GH_CALLS } from './check-alerts.mjs';
import { loadCards, neededBy, setStage, deleteCards, combineCards, STAGES, STAGE_WORD, SHIPPED } from './cards.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// WHY the design folder (Destin, 2026-10-16: "what happened to the real full page with all of our earlier design
// work?"): the live page IS the approved management page — Today, Screens, Big picture — built by its own
// build.py, with Today drawn from cards/. Its pictures (thumbs/, shots/) are served from the same folder.
// WHY pages/work-board/renderer (2026-10-16): the drawing code is the Work board page's own, so it lives with the page
// rather than in a design folder that gets archived when its work merges.
export const PAGE_DIR = path.join(HERE, '..', 'pages', 'work-board', 'renderer');
const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html; charset=utf-8', '.webp': 'image/webp' };

/** Build the full page from the cards. Cached until a card file changes. */
let cache = { key: '', html: '' };
export function buildPage(root, { pageMode = false, tidy = null, release, changes = null, checks, refresh = null } = {}) {
  const dir = path.join(root, 'cards');
  // WHY read here, before the cache check (Destin, 2026-11-11): "Since the last release" must be worked out every time the
  // page is drawn, so a new release tag or a newly merged change can never hide behind a cached page. `release` is passed
  // in by the tests; otherwise it is read from the app folder (a tiny GitHub check, then git).
  // WHY asked here too (Destin, 2026-12-13): a failed nightly or daily check shows at the top of Today. A caller that passes its own
  // `release` (the tests) is not asking GitHub, so no check is asked either unless it passes `checks`.
  checks ??= release === undefined ? checkFacts((cmd, args) => sh(cmd, args, root)) : { failed: [], unknown: 0 };
  release ??= releaseFacts(path.join(workspaceOf(root), 'youcoded'), loadCards(root), { lines: loadLines(root) });
  // WHY the drawing code is in the key too (Destin, 2026-11-12: "how can i judge your work if i cant see it"): a long-running
  // copy of the board kept serving the page it drew before a style fix, so a refresh showed nothing new.
  const code = fs.readdirSync(PAGE_DIR).filter(f => /\.(py|css|json)$/.test(f)).map(f => f + fs.statSync(path.join(PAGE_DIR, f)).mtimeMs).join('|');
  // WHY the run's own file time and the refresh note in the key: a newer nightly run is unpacked into the SAME folder, and the page
  // must show it (and the "checking" / "could not check" line) without restarting the board
  const mt = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
  const runStamp = changes ? mt(path.join(changes, 'changes.json')) + '|' + (refresh ? mt(refresh) : 0) : '';
  const key = (changes ? 'changes|' + changes + '|' + runStamp + '|' : '') + 'code|' + code + '|rel|' + JSON.stringify(release) + '|chk|' + JSON.stringify(checks) + '|' + (pageMode ? 'page|' : '') + 'tidy|' + JSON.stringify(tidy) + '|' + (fs.existsSync(dir) ? fs.readdirSync(dir).map(f => f + fs.statSync(path.join(dir, f)).mtimeMs).join('|') : '');
  if (key === cache.key && cache.html) return cache.html;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'manage-page-'));
  try {
    // WHY no guessed "Working" in page mode (Destin, plan deck S-3): inside YouCoded the page asks the app which
    // chats are open right now, so a branch saved in the last day must not pass for a chat that is working
    fs.writeFileSync(path.join(tmp, 'cards.json'), JSON.stringify({ ...cardsPayload(root, { guessWorking: !pageMode }), ...(tidy ? { tidy } : {}), release, checks }));
    execFileSync('python3', [path.join(PAGE_DIR, 'build.py'), '--cards-json', path.join(tmp, 'cards.json'), '--out', path.join(tmp, 'page.html'), ...(pageMode ? ['--page-mode'] : []), ...(changes ? ['--changes', changes] : []), ...(changes && refresh && fs.existsSync(refresh) ? ['--refresh-json', refresh] : [])], { cwd: PAGE_DIR, stdio: ['ignore', 'pipe', 'pipe'] });
    cache = { key, html: fs.readFileSync(path.join(tmp, 'page.html'), 'utf8') };
    return cache.html;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

function git(root, args) { return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }

/** Pull first, so an edit never lands on top of a stale list. Quiet when there is nothing to pull from. */
function pull(root) {
  try { git(root, ['rev-parse', '--abbrev-ref', '@{u}']); } catch { return 'no upstream'; }
  try { git(root, ['pull', '--ff-only', '-q']); return 'pulled'; } catch (e) { return 'pull failed: ' + String(e.stderr || e.message).split('\n')[0]; }
}

/** Commit only cards/ and push. Returns a plain sentence for the page. */
function save(root, message) {
  try {
    git(root, ['add', '--', 'cards']);
    if (!git(root, ['status', '--porcelain', '--', 'cards'])) return 'Nothing changed on disk.';
    git(root, ['commit', '-q', '-m', message, '--', 'cards']);
  } catch (e) { return 'Saved to the files, but the commit failed: ' + String(e.stderr || e.message).split('\n')[0]; }
  try { git(root, ['rev-parse', '--abbrev-ref', '@{u}']); } catch { return 'Saved and committed (no upstream to push to).'; }
  try { git(root, ['push', '-q']); return 'Saved and backed up.'; }
  catch (e) { return 'Saved and committed, but the push failed: ' + String(e.stderr || e.message).split('\n')[0]; }
}

/** The last day each card file was committed, from one `git log` (empty when root is not a git checkout). */
function lastTouched(root) {
  const out = new Map();
  try {
    let day = '';
    for (const line of git(root, ['log', '--format=@%cs', '--name-only', '--', 'cards']).split('\n')) {
      if (line.startsWith('@')) day = line.slice(1);
      else if (line && !out.has(line)) out.set(line, day);
    }
  } catch { /* not a checkout: rows fall back to the card's created date */ }
  return out;
}

// ---------- live facts from each item's own branches ----------
// WHY (Destin, 2026-10-16: "still missing the colored status chips we decided on"): the approved Today shows
// Checks failing, Not backed up and Working markers and a next-step button. Nothing is typed in by hand: they
// are worked out here from the branches a card lists under `work`, in both the workspace and the app repo.
const LIVE_TTL = 60_000;
let liveCache = { at: 0, root: '', facts: null };

function sh(cmd, args, cwd) {
  const pre = prefetched(cmd, args);
  if (pre !== undefined) return pre;
  try { return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20_000 }).trim(); } catch { return ''; }
}

// WHY prefetch (2026-10-23, Destin: the Work board "takes wayyyy too long"): the board asks GitHub six questions,
// each ~1s, and asked them one after another. prefetch() starts them all at once before the git work; sh() and the
// program's quiet() then take the answer from here instead of asking again.
const PREFETCH = new Map();
const keyOf = (cmd, args) => JSON.stringify([cmd, ...args]);
export function prefetched(cmd, args) { return PREFETCH.get(keyOf(cmd, args)); }
export function prefetch(calls, cwd) {
  return Promise.all(calls.map(([cmd, args]) => new Promise((resolve) => {
    execFile(cmd, args, { cwd, encoding: 'utf8', timeout: 20_000, maxBuffer: 16 * 1024 * 1024 }, (err, out) => {
      PREFETCH.set(keyOf(cmd, args), err ? '' : String(out).trim()); resolve();
    }).stdin?.end();
  })));
}
/** The GitHub questions liveFacts() asks, exactly as it asks them (so prefetched answers match). */
export const LIVE_GH_CALLS = ['youcoded-dev', 'youcoded'].flatMap((repo) => [
  ['gh', ['pr', 'list', '-R', `itsdestin/${repo}`, '--state', 'open', '--limit', '100', '--json', 'number,headRefName,statusCheckRollup,reviewDecision']],
  ['gh', ['pr', 'list', '-R', `itsdestin/${repo}`, '--state', 'merged', '--limit', '200', '--json', 'number,headRefName,mergedAt,title']],
]);

export { CHECK_GH_CALLS };

// WHY the stand-alone board's failed-check line is cached, not asked per page open (review S6): checkFacts used to run two
// gh calls (up to 20 s each) synchronously inside the server's one thread on EVERY page load, so a slow or offline GitHub froze the
// board and every other request. Now the page is drawn at once from the last answer, and a stale answer (older than the 30-minute
// throttle the Screens refresh already uses) is renewed in the background; the next page open shows it.
const CHECKS_TTL = 30 * 60 * 1000;
let checksCache = { at: 0, value: { failed: [], unknown: 0 }, inflight: false };
export function boardChecks({ now = Date.now, ask = null } = {}) {
  if (!checksCache.inflight && now() - checksCache.at >= CHECKS_TTL) {
    checksCache.inflight = true;
    const answers = new Map();
    Promise.all(CHECK_GH_CALLS.map(([cmd, args]) => new Promise((resolve) => {
      const done = (err, out) => { answers.set(keyOf(cmd, args), err ? '' : String(out).trim()); resolve(); };
      if (ask) ask(cmd, args).then((o) => done(null, o), (e) => done(e)); else execFile(cmd, args, { encoding: 'utf8', timeout: 20_000, maxBuffer: 16 * 1024 * 1024 }, done).stdin?.end();
    }))).then(() => {
      const value = checkFacts((cmd, args) => answers.get(keyOf(cmd, args)) ?? '');
      // an all-unknown answer (offline) is retried after ten minutes, not half an hour
      checksCache = { at: value.unknown === CHECK_GH_CALLS.length ? now() - CHECKS_TTL + 10 * 60 * 1000 : now(), value, inflight: false };
    }, () => { checksCache.inflight = false; });
  }
  return checksCache.value;
}
export const _resetBoardChecks = () => { checksCache = { at: 0, value: { failed: [], unknown: 0 }, inflight: false }; };

/** The main workspace folder (where youcoded/ lives), even when root is a session worktree. */
function workspaceOf(root) {
  const common = sh('git', ['-C', root, 'rev-parse', '--path-format=absolute', '--git-common-dir'], root);
  return common ? path.dirname(common) : root;
}

export function liveFacts(root, { now = Date.now(), useGh = true } = {}) {
  if (liveCache.facts && liveCache.root === root && now - liveCache.at < LIVE_TTL) return liveCache.facts;
  const ws = workspaceOf(root);
  const repos = [{ name: 'youcoded-dev', dir: ws }, { name: 'youcoded', dir: path.join(ws, 'youcoded') }].filter(r => fs.existsSync(path.join(r.dir, '.git')));
  const branches = new Map();   // "session/x" → { date, subject, repo }
  for (const r of repos) {
    for (const line of sh('git', ['-C', r.dir, 'for-each-ref', '--format=%(committerdate:iso-strict)\t%(refname:lstrip=3)\t%(contents:subject)', 'refs/remotes/origin'], r.dir).split('\n')) {
      const [date, name, subject] = line.split('\t');
      if (!name || name === 'HEAD') continue;
      const prev = branches.get(name);
      // WHY every repo is kept (Destin, 2026-10-16: "can the git tag include the parent repo?"): one piece of work
      // often has a branch of the same name in both the app and the workspace
      const repos_ = [...new Set([...(prev?.repos || []), r.name])];
      if (!prev || prev.date < date) branches.set(name, { date, subject, repo: r.name, repos: repos_ });
      else prev.repos = repos_;
    }
  }
  // a copy of the work on this computer with changes not committed, or committed but not pushed
  const unsaved = new Set();
  const worktrees = new Map();   // branch → the folder on this computer that has it checked out
  for (const r of repos) {
    let wt = null;
    for (const line of sh('git', ['-C', r.dir, 'worktree', 'list', '--porcelain'], r.dir).split('\n')) {
      if (line.startsWith('worktree ')) wt = line.slice(9);
      else if (line.startsWith('branch refs/heads/') && wt) {
        const b = line.slice(18);
        if (!worktrees.has(b)) worktrees.set(b, path.relative(ws, wt) || '.');
        const dirty = sh('git', ['-C', wt, 'status', '--porcelain', '--untracked-files=no'], wt);
        const ahead = sh('git', ['-C', wt, 'rev-list', '--count', '@{u}..HEAD'], wt);
        if (dirty || (ahead && ahead !== '0')) unsaved.add(b);
      }
    }
  }
  const prs = new Map();   // branch → { repo, number, failing, approved }
  if (useGh) for (const repo of ['youcoded-dev', 'youcoded']) {
    const out = sh('gh', ['pr', 'list', '-R', `itsdestin/${repo}`, '--state', 'open', '--limit', '100', '--json', 'number,headRefName,statusCheckRollup,reviewDecision'], ws);
    let list = []; try { list = JSON.parse(out || '[]'); } catch { /* gh missing or offline: no pull-request facts */ }
    for (const p of list) {
      const states = (p.statusCheckRollup || []).map(c => c.conclusion || c.state);
      const failing = states.some(s => ['FAILURE', 'ERROR', 'CANCELLED', 'TIMED_OUT'].includes(s));
      const passing = states.length > 0 && !failing && states.every(s => ['SUCCESS', 'NEUTRAL', 'SKIPPED'].includes(s));
      const arr = prs.get(p.headRefName) || [];
      arr.push({ repo, number: p.number, failing, passing, approved: p.reviewDecision === 'APPROVED' });
      prs.set(p.headRefName, arr);
    }
  }
  // WHY merged pull requests too (Destin, 2026-10-16: "none of the agentic buildout rows have repo tags?"):
  // a branch is deleted once it merges, so finished phases of work (the Android rebuild's, merged Oct 15)
  // vanished from the page. Each merged pull request stands in for its branch: a chat that finished.
  if (useGh) for (const repo of ['youcoded-dev', 'youcoded']) {
    const out = sh('gh', ['pr', 'list', '-R', `itsdestin/${repo}`, '--state', 'merged', '--limit', '200', '--json', 'number,headRefName,mergedAt,title'], ws);
    let list = []; try { list = JSON.parse(out || '[]'); } catch { /* offline: open branches only */ }
    for (const p of list) {
      const prev = branches.get(p.headRefName);
      if (prev && !prev.merged) { prev.repos = [...new Set([...(prev.repos || []), repo])]; continue; }
      const repos_ = [...new Set([...(prev?.repos || []), repo])];
      const merged = [...(prev?.mergedAs || []), `${repo === 'youcoded' ? '' : 'workspace '}#${p.number}`];
      branches.set(p.headRefName, { date: prev && prev.date > p.mergedAt ? prev.date : p.mergedAt, subject: prev?.subject || p.title, repos: repos_, merged: true, mergedAs: merged });
    }
  }
  liveCache = { at: now, root, facts: { branches, unsaved, prs, worktrees, now } };
  return liveCache.facts;
}

/** The live facts for one card, from the branches it lists under `work`. */
export function factsFor(card, f, { guessWorking = true } = {}) {
  const chats = []; const pulls = []; let unsaved = false; let working = false;
  for (const b of card.work || []) {
    const br = f.branches.get(b);
    const live = guessWorking && br && !br.merged ? f.now - Date.parse(br.date) < 24 * 3600_000 : false;
    working ||= live;
    if (br) chats.push({ date: br.date.slice(0, 10), name: b, result: (br.merged ? `Merged (${br.mergedAs.join(', ')}): ` : '') + (br.subject || ''), live, merged: !!br.merged });
    if (f.unsaved.has(b)) unsaved = true;
    for (const p of f.prs.get(b) || []) pulls.push(p);
  }
  chats.sort((a, b) => (a.date < b.date ? 1 : -1));
  // WHY (Destin, 2026-10-16: "a tag on each card that has its git worktree/branch, kinda similar to the one in
  // the youcoded status bar"): every branch that is this item's work, newest first, with its folder when a copy
  // is open on this computer
  const branchList = (card.work || []).filter(b => f.branches.has(b) || (f.worktrees || new Map()).has(b))
    .map(b => ({ name: b, repos: f.branches.get(b)?.repos || [], date: f.branches.get(b)?.date || '', merged: !!f.branches.get(b)?.merged, worktree: (f.worktrees || new Map()).get(b) || '' }))
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  return {
    branches: branchList,
    chats, unsaved, working, prs: pulls.map(p => `${p.repo === 'youcoded' ? '' : 'workspace '}#${p.number}`),
    failing: pulls.some(p => p.failing), mergeable: pulls.length > 0 && pulls.every(p => p.passing && p.approved),
    lastWork: chats[0]?.date || '',
  };
}

/**
 * Every dated line of docs/shipped.md, newest first: { date, id, title, ref }.
 * WHY (Destin, 2026-11-14: "drop 'became real' and just use shipped … fill in automatically"): Big picture's
 * "Shipped in the last 30 days" used dates typed by hand onto the vision list, which nobody kept up, so it sat
 * empty in a month with 44 merged changes. `cards.mjs close` already writes one dated line here per finished item.
 */
export function shippedLines(root) {
  let text = '';
  try { text = fs.readFileSync(path.join(root, SHIPPED), 'utf8'); } catch { return []; }
  return text.split('\n').map((l) => /^- \[x\] (\d{4}-\d{2}-\d{2}) #(\d+) (.*?)(?: \((.*)\))?$/.exec(l)).filter(Boolean)
    .map((m) => ({ date: m[1], id: Number(m[2]), title: m[3], ref: m[4] || '' })).sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function cardsPayload(root, { live = true, guessWorking = true } = {}) {
  const cards = loadCards(root);
  const nb = neededBy(cards);
  // WHY (approved Today: one date per row, at the far right): a card's last commit is when it was last worked on
  const touched = lastTouched(root);
  const f = live ? liveFacts(root) : null;
  return {
    shipped: shippedLines(root),
    stages: STAGES.map(s => ({ id: s, word: STAGE_WORD[s] })),
    cards: cards.map(c => {
      const live_ = f ? factsFor(c, f, { guessWorking }) : { chats: [], unsaved: false, working: false, prs: [], failing: false, mergeable: false, lastWork: '' };
      return { id: c.id, title: c.title, stage: c.stage, priority: c.priority || '', summary: c.summary || '', area: c.area || '', side: c.side || '',
        platform: c.platform || '', paused: c.paused || '', tags: c.tags, needs: c.needs.map(Number), related: c.related.map(Number), work: c.work, vision: c.vision,
        neededBy: nb.get(String(c.id)) || [], release: c.release || '', created: c.created || '', branch: c.branch || '', finish: c.finish || '',
        // WHY the later of the two: work on its branches is when it was last worked on; the card's own edit counts too
        updated: [touched.get(c.file) || '', live_.lastWork].sort().pop(), report: c.report || '', why: c.why || '', body: c.body || '', file: c.file, live: live_ };
    }),
  };
}

function readBody(req) {
  return new Promise((res, rej) => { let b = ''; req.on('data', d => { b += d; if (b.length > 1e6) req.destroy(); }); req.on('end', () => { try { res(JSON.parse(b || '{}')); } catch (e) { rej(e); } }); });
}

/** Tidy up facts for the browser runner, the same ones the YouCoded page's program works out. WHY (2026-11-11): without them
 *  the browser copy showed a hand-typed Oct 12 snapshot of leftover work as if it were today's. Imported late: the program imports this file. */
async function tidyNow(root) {
  try { const { tidyFacts } = await import('./work-items-program.mjs'); return tidyFacts(root, loadCards(root), { cacheScan: true }); } catch { return null; }
}

export function makeServer(root, { useGit = true, tidy = false, changes = null, latest = null } = {}) {
  // WHY `latest` (Destin, 2026-12-13): with no run named, the Screens tab follows scratch/what-changed/latest, the nightly comparison.
  // `latest` is { base?, run?, now? } for tests (where the run lives, and how a refresh is made). The run is looked up on every request, so
  // a newer download that lands while the board is open shows on the next reload.
  // WHY a folder of its own: a run's pictures live with the run (scratch/), never copied into the page's folder
  const boardNow = () => { const r = latest ? latestRun(latest.base) : changes; return r ? path.resolve(r, 'board') : null; };
  const refreshFile = latest ? statusFile(latest.base) : null;
  return http.createServer(async (req, res) => {
    const send = (code, obj, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }); res.end(type === 'application/json' ? JSON.stringify(obj) : obj); };
    try {
      // WHY only 127.0.0.1 and same-origin posts: this server writes files; nothing else on the network or in another tab may drive it
      const origin = req.headers.origin;
      if (req.method === 'POST' && origin && origin !== `http://${req.headers.host}`) return send(403, { error: 'Refused: request came from another page.' });
      if (req.method === 'GET' && (req.url === '/' || req.url.startsWith('/?'))) {
        if (useGit) pull(root);
        // WHY not awaited: a download takes minutes; the page is drawn now from the last downloaded run, and says how old it is
        if (latest) refreshLatest({ base: latest.base, run: latest.run, now: latest.now });
        return send(200, buildPage(root, { tidy: tidy ? await tidyNow(root) : null, changes: boardNow(), refresh: refreshFile, checks: boardChecks() }), 'text/html; charset=utf-8');
      }
      if (req.method === 'GET' && !req.url.startsWith('/api/')) {
        // WHY the containment check: only files inside the page's own folder (or the run's board/) are served, never ../ outside it
        let rel = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
        let base = PAGE_DIR;
        const board = boardNow();
        if (board && rel.startsWith('changes/')) { base = board; rel = rel.slice('changes/'.length); }
        const file = path.resolve(base, rel);
        if (!file.startsWith(path.resolve(base) + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return send(404, { error: 'Not found.' });
        res.writeHead(200, { 'content-type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'max-age=3600' });
        return fs.createReadStream(file).pipe(res);
      }
      if (req.method === 'GET' && req.url === '/api/cards') { if (useGit) pull(root); return send(200, cardsPayload(root)); }
      if (req.method !== 'POST') return send(404, { error: 'Not found.' });
      const body = await readBody(req);
      if (useGit) pull(root);
      let result, msg;
      if (req.url === '/api/stage') { result = setStage(root, body.ids, body.stage); msg = `cards: moved ${result.map(i => '#' + i).join(', ')} to ${STAGE_WORD[body.stage]} (management page)`; }
      else if (req.url === '/api/delete') { result = deleteCards(root, body.ids); msg = `cards: deleted ${result.map(i => '#' + i).join(', ')} (management page)`; }
      else if (req.url === '/api/combine') { result = combineCards(root, body.ids, body.keep, body.title); msg = `cards: combined ${result.merged.map(i => '#' + i).join(', ')} into #${result.kept} (management page)`; }
      else return send(404, { error: 'Not found.' });
      const saved = useGit ? save(root, msg + '\n\nCo-Authored-By: Claude Opus 5.5 (1M context) <noreply@anthropic.com>') : 'Saved to the files.';
      return send(200, { ok: true, result, saved, ...cardsPayload(root) });
    } catch (e) {
      // WHY the rule text as-is: check() already words each refusal for a person ("…consolidate them into one card")
      return send(400, { error: String(e.message || e) });
    }
  });
}

function main() {
  const argv = process.argv.slice(2);
  const opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
  const root = opt('--root') || execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  // WHY the nightly run is the default (Destin, 2026-12-13): `--changes <run>` still shows that run; `--no-latest` shows no run at all
  const named = opt('--changes');
  const srv = makeServer(root, { useGit: !argv.includes('--no-git'), tidy: true, changes: named, latest: named || argv.includes('--no-latest') ? null : {} });
  srv.listen(Number(opt('--port') || 0), '127.0.0.1', () => console.log(`[manage] http://127.0.0.1:${srv.address().port}/`));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
