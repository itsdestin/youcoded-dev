// Each screen mistake on a drawn page: a real example of it is found, and the near-misses that are fine are not.
// A finding that turns out to be fine on a real screen gets its case here, as a near-miss.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openBrowser } from '../engine.mjs';
import { checkScreen, findDecisions, notChecked, readRewordings, rewordings, wordFindings } from '../screen-mistakes.mjs';
import { markShot, readShotMark } from '../shotmark.mjs';

const hasChrome = spawnSync('google-chrome-stable', ['--version']).status === 0;
const CSS = `:root{--accent:#8B47B8;--destructive:#c0392b} body{margin:0;font:14px sans-serif;background:#fff}
 .card{position:relative;margin:20px;width:400px;padding:12px;border:1px solid #bbb;border-radius:12px;background:#f4f4f4}
 .row{display:flex;gap:8px;align-items:center} .stack{display:flex;flex-direction:column;gap:8px} .stack>*{width:100%}
 button{font:12px sans-serif;height:30px;padding:0 12px;border-radius:14px;border:1px solid #777;background:transparent}
 .fill{background:var(--accent);color:#fff;border-color:transparent} .red{background:var(--destructive);color:#fff;border-color:transparent}
 .bleed{margin:8px -12px;height:1px;background:#999} .list{height:80px;overflow-y:auto} .list>div{height:30px;background:#dde}
 .fade{mask-image:linear-gradient(#000 60%,transparent)} b{font-weight:600} b,h2{display:block;margin:0;font-size:14px}`;
const items = '<div>one</div><div>two</div><div>three</div><div>four</div><div>five</div>';

let browser, tab;
before(async () => { if (hasChrome) { browser = await openBrowser({ width: 900, height: 700 }); tab = await browser.newTab(); await tab.prepare({ theme: 'light', width: 900, height: 700 }); } });
after(() => browser?.close());

async function kinds(html, pairs) {
  await tab.evaluate(`document.head.innerHTML = ${JSON.stringify(`<style>${CSS}</style>`)}; document.body.innerHTML = ${JSON.stringify(html)}; 1`);
  const { checks } = await checkScreen(tab, { pairs });
  assert.equal(checks.failed, undefined);
  return checks.mistakes;
}
const wrong = (kind, name, html, says) => test(`${kind}: ${name}`, { skip: !hasChrome }, async () => {
  const got = await kinds(html); assert.deepEqual(got.map((m) => m.kind), [kind], JSON.stringify(got)); assert.match(got[0].say, says); assert.equal(got[0].at.length, 4);
});
const fine = (kind, name, html) => test(`${kind}, fine: ${name}`, { skip: !hasChrome }, async () => assert.deepEqual(await kinds(html), []));
const card = (inside) => `<div class="card">${inside}</div>`;

wrong('line', 'a rule from edge to edge of a card', card('<p>a</p><div class="bleed"></div><p>b</p>'), /across the whole width of a box/);
wrong('line', 'a border under a card\'s header', card('<div style="margin:0 -12px;padding:12px;border-bottom:1px solid #999">Head</div><p>b</p>'), /line/);
wrong('line', 'an empty box with only a top border, above a menu\'s buttons', '<div class="card" style="padding:0"><p>a</p><div style="border-top:1px solid #999"></div><div class="row" style="gap:0"><button style="flex:1;border:0">Resume</button><button style="flex:1;border:0">New</button></div></div>', /Resume/);
wrong('line', 'in a popup, named', '<div role="dialog" aria-label="Rename" class="card"><p>a</p><div class="bleed"></div><p>b</p></div>', /in "Rename"/);
fine('line', 'the tapered line', card('<p>a</p><div class="bleed" style="background:linear-gradient(to right,transparent,#999 8%,#999 92%,transparent)"></div><p>b</p>'));
fine('line', 'a picture meeting its caption bar', card('<div style="margin:-12px -12px 0;height:60px;background:#cde;border-bottom:1px solid #999"></div><p>name</p>'));
fine('line', 'a toolbar meeting the document under it', card('<div style="margin:0 -12px;padding:8px;border-bottom:1px solid #999">Bold</div><iframe style="display:block;margin:0 -12px;width:424px;height:60px;border:0"></iframe>'));
fine('line', 'the same with buttons floating over most of it', card('<div style="margin:-12px -12px 0;height:60px;background:#cde;border-bottom:1px solid #999"></div><p>name</p><button style="position:absolute;left:140px;top:40px;width:250px;height:40px;background:#fff">Edit</button>'));
fine('line', 'a heading in a document shown in a card', card('<div style="margin:0 -12px"><h2 style="border-bottom:1px solid #999">Notes</h2><p>x</p><p>y</p></div>'));
fine('line', 'behind an open popup\'s dimmed background', `${card('<p>a</p><div class="bleed"></div><p>b</p>')}<div style="position:fixed;inset:0;background:#0008"></div>`);
fine('line', 'a card\'s own outline, and a text box\'s underline', card('<input style="border:0;border-bottom:1px solid #999;width:200px"><p>b</p>'));

wrong('cutoff', 'a list with no fade', card(`<div class="list">${items}</div>`), /bottom edge/);
wrong('cutoff', 'a sideways row with no fade', card('<div style="display:flex;overflow-x:auto;scrollbar-width:none">' + '<span style="flex:none;width:120px;height:30px;background:#dde;margin-right:4px">chip</span>'.repeat(6) + '</div>'), /right edge/);
fine('cutoff', 'a list that fades', card(`<div class="list fade">${items}</div>`));
fine('cutoff', 'the wrapper of the same size fades', card(`<div class="fade"><div class="list">${items}</div></div>`));
fine('cutoff', 'a list that fits', card('<div class="list"><div>one</div></div>'));
fine('cutoff', 'the page itself, cut by the window', `<div style="height:100vh;overflow-y:auto">${'<p>line</p>'.repeat(60)}</div>`);

wrong('order', 'filled on the left', card('<div class="row"><button class="fill">Save</button><button>Cancel</button></div>'), /"Save" is left of "Cancel"/);
wrong('order', 'stacked with filled underneath', card('<div class="stack"><button>Cancel</button><button class="red">Delete</button></div>'), /"Delete" is under "Cancel"/);
fine('order', 'filled on the right', card('<div class="row"><button>Cancel</button><button class="fill">Save</button></div>'));
fine('order', 'stacked with filled on top', card('<div class="stack"><button class="fill">Save</button><button>Cancel</button></div>'));
fine('order', 'a set of choices with one chosen', card('<div class="row"><button aria-pressed="true" class="fill">All</button><button aria-pressed="false">Images</button></div>'));
fine('order', 'delete far left, Save at the right', card('<div class="row"><button style="color:red">Delete</button><button>Cancel</button><button class="fill">Save</button></div>'));
fine('order', 'a status button above a full-width action', card('<div class="stack" style="align-items:flex-start"><button style="width:120px">Synced</button><button class="fill">New chat</button></div>'));

// A lone filled button at the bottom-left of a popup, card or notice.
const save = '<button class="fill">Save</button>', dialog = (inside, style = '') => `<div role="dialog" aria-label="Rename" class="card" style="${style}">${inside}</div>`;
wrong('order', 'alone at the bottom-left of a card', card(`<p>Pick a name.</p>${save}`), /"Save" sits alone at the bottom-left/);
wrong('order', 'alone at the bottom-left of a popup, in a row of its own', dialog(`<h2>Rename</h2><input style="width:100%"><div class="row">${save}</div>`), /bottom-left in "Rename"/);
wrong('order', 'alone at the bottom-left of a notice, beside its icon', card(`<div class="row" style="align-items:flex-start"><svg width="20" height="20"></svg><div style="flex:1"><p>It did not load.</p>${save}</div></div>`), /bottom-left/);
wrong('order', 'alone at the bottom-left with one line of small print under it', card(`<p>Pick a name.</p>${save}<p>You can change it later.</p>`), /bottom-left/);
wrong('order', 'a red one alone at the bottom-left', card('<p>Remove it for good.</p><button class="red">Remove</button>'), /"Remove" sits alone/);
wrong('order', 'alone at the bottom-left of a banner, with only its page dots lower down', card(`<h2>Featured</h2><p>A plugin.</p>${save}<div style="position:absolute;right:12px;bottom:2px;display:flex;gap:4px">${'<button aria-label="Next" style="width:8px;height:8px;padding:0;background:#999"></button>'.repeat(3)}</div>`), /bottom-left/);
fine('order', 'alone at the bottom-right', card(`<p>Pick a name.</p><div class="row" style="justify-content:flex-end">${save}</div>`));
fine('order', 'alone and full width', card(`<p>Pick a name.</p><button class="fill" style="width:100%">Save</button>`));
fine('order', 'full width of its own column', dialog(`<div class="row" style="align-items:flex-start"><div style="width:150px"><p>Pick a name.</p><button class="fill" style="width:100%">Save</button></div><div style="flex:1"><p>What it looks like</p></div></div>`));
fine('order', 'centred in an empty state', card(`<div style="text-align:center"><p>Nothing here yet.</p>${save}</div>`));
fine('order', 'centred on a first-run screen', `<div style="height:600px;display:flex;flex-direction:column;align-items:center;justify-content:center"><h2>Welcome</h2>${save}</div>`);
fine('order', 'balanced by something at the right of its line', card(`<p>Pick a name.</p><div class="row" style="justify-content:space-between">${save}<span>2 of 3</span></div>`));
fine('order', 'on one line after its text', card(`<p>Names</p><div class="row"><span>Pick a name.</span>${save}</div>`));
fine('order', 'in the flow of a page, which is no card', `<div style="padding:40px"><h2>About</h2><p>Some words.</p>${save}<p>More words.</p></div>`);
fine('order', 'in the flow of a card, with more to do under it', card(`<p>First, pick a name.</p>${save}<p>Then a folder.</p><input style="width:100%">`));
fine('order', 'a toolbar', card(`<div class="row">${save}</div>`));
fine('order', 'the chosen chip, wrapped onto its own line', card('<p>Show</p><div class="row" style="flex-wrap:wrap"><button style="width:250px">All</button><button style="width:200px" class="fill">Images</button></div>'));
fine('order', 'a chosen tab', card('<p>Show</p><div role="tablist"><button role="tab" aria-selected="true" class="fill">All</button></div>'));
fine('order', 'in a chat bubble', `<div class="card assistant-bubble"><p>Here it is.</p>${save}</div>`);

wrong('height', 'a tall search box beside a small button', card('<div class="row"><div style="border:1px solid #999;padding:8px"><input placeholder="Search files" style="border:0;height:20px"></div><button>Add file</button></div>'), /"Add file" is 30px, "Search files" is 38px/);
wrong('height', 'two buttons', card('<div class="row"><button>Cancel</button><button style="height:36px">Keep</button></div>'), /different heights/);
fine('height', 'one height', card('<div class="row"><button>Cancel</button><button>Keep</button></div>'));
fine('height', 'a small icon button beside a button', card('<div class="row"><button aria-label="Info" style="height:20px;padding:0 6px">i</button><button>Keep</button></div>').replace('>i<', '><svg width="8" height="8"></svg><'));
fine('height', 'a big text box beside its button', card('<div class="row"><textarea style="height:46px">x</textarea><button>Send</button></div>'));
fine('height', 'rows wrapped onto two lines', card('<div class="row" style="flex-wrap:wrap"><button style="width:300px">Cancel</button><button style="width:300px;height:36px">Keep</button></div>'));

wrong('question', 'a setting\'s name', card('<b>Which service is this for?</b><input>'), /"Which service is this for\?"/);
wrong('question', 'a popup that only explains', '<div role="dialog" aria-label="Help" class="card"><h2>What is Tailscale?</h2><p>It connects.</p><button aria-label="Close">✕</button></div>', /in "Help"/);
fine('question', 'a yes-or-no popup', '<div role="dialog" class="card"><h2>Remove backup?</h2><button class="red">Remove</button><button>Cancel</button></div>'.replace('</h2>', '</h2><div class="stack">').replace('</div>', '</div></div>'));
fine('question', 'a popup answered by a switch', '<div role="dialog" class="card"><h2>Reduce visual effects?</h2><div class="card"><button role="switch" aria-checked="false"></button></div><button class="fill" style="width:100%">Dismiss</button></div>');
fine('question', 'the name of a switch', '<div role="dialog" aria-label="Close" class="card"><h2>Close window</h2><div class="card"><button role="switch" aria-checked="false"></button><label>Resume next time?</label></div><div class="row"><button>Cancel</button><button class="fill">Close it</button></div></div>');
wrong('question', 'a text field in a popup that also has a switch', '<div role="dialog" aria-label="Close" class="card"><h2>Close window</h2><div class="card"><button role="switch" aria-checked="false"></button><label>Resume</label></div><div class="card"><label>Which folder?</label><input></div></div>', /Which folder/);
fine('question', 'words in a sentence, a document or someone\'s chat name', card('<p><b>Why?</b> Because.</p><button><b>Why is the sky blue?</b></button><div><h2>Why?</h2><p>x</p><p>y</p></div>'));
fine('line', 'inside a tool or question card, which the guide does not rule yet', `<div data-tool-use-id="t">${card('<p>a</p><div class="bleed"></div><p>b</p>')}</div>`);
fine('question', 'the assistant asking in the chat', `<div data-entry-key="1">${card('<b>Which one do you want?</b>')}</div>`);

// ── His words ──
const PAGE = `# X
Goal: y
## a | b | current
- D1 | 2026-12-25 | d#W-1/x | pic: none
  He reworded “After the copy, the project stays in sync.” (seen with: Continue here) to:
  > After the first download, the project and all of its files stay in sync between Phone and Desktop.
- D2 | 2026-12-25 | d#Q-1 | pic: none
  The popup says it is offline.
  > this should just be a normal resume button, then offer a popup that explains the phone is offline
- D3 | 2026-12-25 | d#W-1/y | pic: none
  He reworded “Continue here” to:
  > Continue on this device`;
const says = (text) => wordFindings([{ text, at: [0, 0, 1, 1] }], rewordings(PAGE)).map((m) => m.say);

test('words: only what he typed over the screen\'s own words is read', () => assert.deepEqual(rewordings(PAGE).map((r) => r.id), ['D1', 'D3']));
test('words: a word changed, added or dropped is found, and so is the wording he replaced', () => {
  assert.match(says('After the first download, the project and its files stay in sync between Phone and Desktop.')[0], /his words were changed \(D1\)/);
  assert.match(says('After the first download, the folder and all of its files stay in sync between Phone and Desktop.')[0], /D1/);
  assert.match(says('After the copy, the project stays in sync.')[0], /he replaced \(D1\)/);
});
test('words, fine: his words, a typo fixed, a name filled in, a short label used elsewhere, other text', () => {
  for (const t of ['After the first download, the project and all of its files stay in sync between Phone and Desktop.', 'After the first download the project, and all of its files, stay in sync between Laptop and Desktop.',
    'After the first downlaod, the project and all of its files stay in sync between Phone and Desktop.', 'Continue here', 'The phone is offline, so this resumes later on a normal device.']) assert.deepEqual(says(t), [], t);
});
test('words: read off the drawn page', { skip: !hasChrome }, async () => {
  const got = await kinds(card('<p>After the copy, <i>the project</i> stays in sync.</p>'), rewordings(PAGE)); assert.deepEqual(got.map((m) => m.kind), ['words']);
});
test('the deck tool still writes the sentence these are read from', () => {
  assert.ok(readFileSync(new URL('../../ui-review/deck/decisions.py', import.meta.url), 'utf8').includes('He reworded “{was}”{seen} to:'));
});
test('the decisions page is the nearest one above the pictures, never one outside the checkout, else this chat\'s own', () => {
  const env = { ...process.env };
  const d = mkdtempSync(join(tmpdir(), 'dec-')); mkdirSync(join(d, 'repo/.git'), { recursive: true }); mkdirSync(join(d, 'repo/feature/pictures'), { recursive: true }); writeFileSync(join(d, 'decisions.md'), '');
  try {
    process.env.YOUCODED_DECISIONS_STATE = d; process.env.CLAUDE_CODE_SESSION_ID = 'chat-1';
    assert.equal(findDecisions(null, join(d, 'repo/feature/pictures')), null);
    writeFileSync(join(d, 'chat-1.json'), JSON.stringify({ page: join(d, 'decisions.md') }));
    assert.equal(findDecisions(null, join(d, 'repo/feature/pictures')), join(d, 'decisions.md'));
    writeFileSync(join(d, 'repo/feature/decisions.md'), ''); assert.equal(findDecisions(null, join(d, 'repo/feature/pictures')), join(d, 'repo/feature/decisions.md'));
  } finally { process.env = env; rmSync(d, { recursive: true }); }
});

test('the result rides inside the picture, in any alphabet, and a check that broke never reads as clean', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const info = { by: 'shoot', checks: { v: 1, mistakes: [{ kind: 'order', say: '“Save” … ✕ 😀', at: [1, 2, 3, 4] }] } };
  assert.deepEqual(readShotMark(markShot(png, info)), info);
  const { checks } = await checkScreen({ evaluate: async () => { throw new Error('gone'); } }); assert.equal(checks.failed, 'gone'); assert.deepEqual(checks.ran, []);
});

// A tab that answers each question in turn; an Error is thrown, like a page that stopped answering.
const tabSaying = (...answers) => ({ evaluate: async () => { const a = answers.shift(); if (a instanceof Error) throw a; return a; } });
const ROW = [{ row: 'buttons', clips: false, at: [1, 2, 3, 4], children: [{ label: 'a', height: 20 }, { label: 'b', height: 30 }] }];
const SEEN = ['height', 'line', 'cutoff', 'order', 'question'];

test('the picture says which kinds were looked for: his words only when his page is known', async () => {
  assert.deepEqual((await checkScreen(tabSaying(1, [], []))).checks, { v: 3, ran: SEEN, mistakes: [] });
  assert.deepEqual((await checkScreen(tabSaying(1, [], []), { pairs: null })).checks.ran, SEEN);
  assert.deepEqual((await checkScreen(tabSaying(1, [], []), { pairs: [] })).checks.ran, [...SEEN, 'words']);
  assert.equal(readRewordings(null), null);
});
test('what was found before a check broke is kept, and the picture still does not read as clean', async () => {
  const { parts, checks } = await checkScreen(tabSaying(2, ROW, new Error('gone'), []), { pairs: rewordings(PAGE) });
  assert.equal(parts.length, 1); assert.equal(checks.failed, 'gone'); assert.deepEqual(checks.ran, ['words']);
  assert.deepEqual(checks.mistakes.map((m) => [m.kind, m.at]), [['height', [2, 4, 6, 8]]]);
});
test('a taken picture whose checks could not run is listed, with why', () => {
  const r = (name, checks) => ({ name, theme: 'light', ok: true, checks });
  assert.deepEqual(notChecked([r('a', { failed: 'gone', mistakes: [] }), r('b', { ran: SEEN, mistakes: [] }), { ...r('c', { failed: 'x' }), ok: false }]), ['a · light — gone']);
});
