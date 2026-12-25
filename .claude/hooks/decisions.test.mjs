// .claude/hooks/decisions.test.mjs
// Run: node --test .claude/hooks/decisions.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOOK = path.join(HERE, 'decisions.mjs');
const CLI = path.resolve(HERE, '..', '..', 'scripts', 'ui-review', 'review-cards.py');
const SID = '11111111-aaaa-bbbb-cccc-000000000000';

const part = (id, name, state, words, n) => `## ${id} | ${name} | ${state}\n- D${n} | 2026-12-25 | grow#Q-${n} | pic: none\n  Said about ${name}.\n  > ${words}\n`;
const PAGE = '# Kites\nGoal: Kites fly.\n'
  + part('tail', 'The tail', 'current', 'make it "long" — $& $HOME `x` \\n ✓', 1)
  + part('string', 'The string', 'built', 'red string', 2)
  + part('everywhere', 'Everywhere', 'built', 'say kite, never toy', 3)
  + part('unsorted', 'Not filed yet', 'current', 'a loose one', 4);

function rig(t, page = PAGE, { tied = true } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'decisions-hook-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, "it's here", 'decisions.md');
  fs.mkdirSync(path.dirname(file));
  if (page !== null) fs.writeFileSync(file, page);
  const env = { ...process.env, YOUCODED_DECISIONS_STATE: path.join(dir, 'state'), CLAUDE_CODE_SESSION_ID: SID };
  fs.mkdirSync(env.YOUCODED_DECISIONS_STATE);
  const state = (sid) => path.join(env.YOUCODED_DECISIONS_STATE, `${sid}.json`);
  if (tied) fs.writeFileSync(state(SID), JSON.stringify({ page: file }));
  const raw = (input, over = {}) => spawnSync(process.execPath, [HOOK], { input, encoding: 'utf8', env: { ...env, ...over } });
  const hook = (input, over) => {
    const r = raw(JSON.stringify({ session_id: SID, cwd: dir, ...input }), over);
    assert.equal(r.status, 0);
    return { err: r.stderr, out: r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : null };
  };
  const cli = (...args) => spawnSync('python3', [CLI, 'decisions', ...args], { encoding: 'utf8', env });
  return {
    dir, file, state, raw, hook, cli,
    start: (over, e) => hook({ hook_event_name: 'SessionStart', source: 'startup', ...over }, e),
    tool: (tool_name, tool_input, e) => hook({ hook_event_name: 'PreToolUse', tool_name, tool_input }, e),
    agent(prompt, e) { return this.tool('Agent', { description: 'd', prompt, subagent_type: 'general-purpose', run_in_background: false }, e); },
  };
}
const count = (text, piece) => text.split(piece).length - 1;
const untouched = (r) => { assert.equal(r.out, null); assert.equal(r.err, ''); };
const openly = (r, re) => { assert.equal(r.out, null); assert.match(r.err, re); assert.equal(count(r.err, '\n'), 1); };

test('the chat is given the goal, the parts, everywhere and the current part, dated', (t) => {
  const r = rig(t);
  for (const source of ['startup', 'resume', 'compact', 'clear']) {
    const { out, err } = r.start({ source });
    const text = out.additionalContext;
    assert.equal(err, ''); assert.equal(out.hookEventName, 'SessionStart');
    assert.match(text, /copied \d{4}-\d\d-\d\d \d\d:\d\d from .*the latest one wins/);
    assert.match(text, /# Kites\nGoal: Kites fly\.\nParts:\ntail \| The tail \| current \| 1 entries\n/);
    assert.ok(text.includes('  > make it "long" — $& $HOME `x` \\n ✓') && text.includes('> say kite, never toy'));
    assert.ok(!text.includes('red string') && !text.includes('a loose one'));
    assert.match(text, /not filed under a part yet: 1\. Read them: python3 .* show '.*it'\\''s here\/decisions\.md' unsorted/);
    assert.ok(!text.includes('NOT in this message'));
  }
});

test('the chat is told to have finished work checked decision by decision, by a brief that exists', (t) => {
  const text = rig(t).start().out.additionalContext;
  const brief = text.match(/Follow (\S+decision-checker\.md)/)?.[1];
  assert.ok(brief && fs.existsSync(brief));
  assert.match(text, /fresh helper on opus that did not make it/);
});

test('too much for one message: whole parts that fit, and the command for the rest', (t) => {
  const long = (id, n) => part(id, `Part ${id}`, 'current', 'w'.repeat(3900), n);
  const r = rig(t, `# K\nGoal: g.\n${long('a', 1)}${long('b', 2)}${long('c', 3)}`);
  const text = r.start().out.additionalContext;
  assert.ok(text.length <= 9500 && text.length > 7800, String(text.length));
  assert.equal(count(text, 'w'.repeat(3900)), 2);
  assert.match(text, /NOT in this message[^\n]*: c\. /);
  const many = '# K\nGoal: g.\n' + Array.from({ length: 300 }, (_, i) => `## p${i} | A part with quite a long name ${i} | planned\n`).join('');
  const short = rig(t, many).start().out.additionalContext;
  assert.ok(short.length < 9500 && short.includes('list of parts is too long'));
});

test('a helper without a Decisions line, or with an unknown part, is refused with the list', (t) => {
  const r = rig(t);
  for (const [prompt, why] of [['Do it.', /needs to be told/], ['Do it.\nDecisions:', /needs to be told/], ['Decisions: tail, tale\nDo it.', /no part "tale"/], ['We said Decisions: tail', /needs to be told/]]) {
    const { out } = r.agent(prompt);
    assert.equal(out.permissionDecision, 'deny'); assert.match(out.permissionDecisionReason, why);
    assert.match(out.permissionDecisionReason, /tail \| The tail\nstring \| The string/);
    assert.match(out.permissionDecisionReason, /small lookup about none of them, or for a fresh reader or tester/);
    assert.ok(!('updatedInput' in out));
  }
});

test('a helper gets its parts exactly as `decisions show` prints them, and every other field is kept', (t) => {
  const r = rig(t);
  const shown = r.cli('show', r.file, 'tail', 'string').stdout.trimEnd();
  const { out } = r.agent('Do it.\nDecisions: tail, `string`.\nThen stop.');
  assert.ok(!('permissionDecision' in out));
  const { prompt, ...rest } = out.updatedInput;
  assert.deepEqual(rest, { description: 'd', subagent_type: 'general-purpose', run_in_background: false });
  assert.ok(prompt.startsWith('Do it.\nDecisions: tail, `string`.\nThen stop.\n\n[Decisions page: start | parts: tail, string |'));
  assert.ok(prompt.includes(`\n${shown}\n[Decisions page: end]`));
});

test('none passes untouched', (t) => {
  const r = rig(t);
  for (const line of ['none', 'None.', 'none (a small lookup)', 'none, a fresh reader']) untouched(r.agent(`Decisions: ${line}\nLook.`));
});

test('the text is never there twice, and a passed-on copy is replaced by the latest', (t) => {
  const r = rig(t);
  const once = r.agent('Do it.\nDecisions: tail').out.updatedInput.prompt;
  fs.writeFileSync(r.file, PAGE.replace('make it "long"', 'make it short'));
  for (const passed of [once, `Your parent was told:\n${once}\nNow go on.`, once + once.slice(once.indexOf('\n\n[Decisions'))]) {
    const again = r.agent(passed).out.updatedInput.prompt;
    assert.equal(count(again, '[Decisions page: start'), 1); assert.equal(count(again, '# Kites'), 1);
    assert.ok(again.includes('make it short') && !again.includes('make it "long"'));
  }
  assert.equal(r.agent(once.replace('Decisions: tail\n', '')).out.permissionDecision, 'deny');
});

test('a message is never refused; named parts go to a helper of this chat only', (t) => {
  const r = rig(t);
  const id = 'a94876296533aeedc', m = 'Also this.\nDecisions: string';
  untouched(r.tool('SendMessage', { to: id, message: 'Go on.' }));
  untouched(r.tool('SendMessage', { to: id, message: 'Decisions: none' }));
  const live = r.tool('SendMessage', { to: id, summary: 's', message: m, type: 'message', recipient: id, recipient_kind: 'agent', content: m }).out.updatedInput;
  assert.ok(live.message.includes('> red string')); assert.equal(live.content, live.message); assert.equal(live.recipient, id); assert.equal(live.summary, 's');
  assert.ok(r.tool('SendMessage', { to: id, message: m }).out.updatedInput.message.includes('> red string'));
  for (const to of ['uds:/x', 'worker', 'worker [3fa9c1]', 'main']) {
    const { out } = r.tool('SendMessage', { to, message: m, recipient_kind: 'session' });
    assert.ok(!out.updatedInput && !out.permissionDecision); assert.match(out.additionalContext, /may be another session/);
    untouched(r.tool('SendMessage', { to, message: 'Go on.' }));
  }
  const bad = r.tool('SendMessage', { to: id, message: 'Decisions: tale' }).out;
  assert.ok(!bad.updatedInput && !bad.permissionDecision); assert.match(bad.additionalContext, /no part "tale"/);
});

test('a workflow must say which decisions apply, and is handed them as args.decisions', (t) => {
  const r = rig(t);
  const no = r.tool('Workflow', { script: 'await agent("x")' }).out;
  assert.equal(no.permissionDecision, 'deny'); assert.match(no.permissionDecisionReason, /args\.decisions/); assert.match(no.permissionDecisionReason, /decisions show/);
  untouched(r.tool('Workflow', { script: '// Decisions: none\nawait agent("x")' }));
  untouched(r.tool('Workflow', { name: 'saved' }));
  const script = '// Decisions: tail\nawait agent(`Do it. ${args.decisions}`)';
  const shown = r.cli('show', r.file, 'tail').stdout.trimEnd();
  assert.deepEqual(r.tool('Workflow', { script }).out.updatedInput, { script, args: { decisions: shown } });
  assert.deepEqual(r.tool('Workflow', { script, args: { n: 1, decisions: 'old' } }).out.updatedInput.args, { n: 1, decisions: shown });
  fs.writeFileSync(path.join(r.dir, 'w.js'), script);
  assert.equal(r.tool('Workflow', { scriptPath: 'w.js' }).out.updatedInput.args.decisions, shown);
  for (const input of [{ script, args: ['a'] }, { script: '// Decisions: tail\nawait agent("x")' }, { script: script.replace(': tail', ': tale') }]) {
    const { out } = r.tool('Workflow', input);
    assert.ok(!out.updatedInput && !out.permissionDecision); assert.match(out.additionalContext, /No decisions were passed/);
  }
});

test('an untied chat, an untied-again chat and other tools are left alone in silence', (t) => {
  const r = rig(t, PAGE, { tied: false });
  untouched(r.start()); untouched(r.agent('Do it.')); untouched(r.tool('Workflow', { script: 'x' }));
  fs.writeFileSync(r.state(SID), JSON.stringify({ looked: {} }));
  untouched(r.start()); untouched(r.agent('Do it.'));
  fs.writeFileSync(r.state(SID), JSON.stringify({ page: r.file }));
  untouched(r.tool('Bash', { command: 'ls' }));
  untouched(rig(t, '# K\nGoal: g.\n## unsorted | Not filed yet | current\n').agent('Do it.'));
});

test('anything broken lets the call through with one line', (t) => {
  openly(rig(t, null).agent('Do it.'), /nothing was added.*no decisions\.md/);
  openly(rig(t, '# K\nno goal\n').start(), /line 2/);
  const r = rig(t);
  openly(r.agent('Do it.', { PATH: '/nonexistent' }), /ENOENT/);
  const bin = path.join(r.dir, 'bin'); fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, 'python3'), '#!/bin/sh\nexec /bin/sleep 30\n', { mode: 0o755 });
  openly(r.agent('Do it.', { PATH: bin }), /ETIMEDOUT/);
  openly(r.tool('Workflow', { scriptPath: 'gone.js' }), /ENOENT/);
  fs.writeFileSync(r.state(SID), '{broken'); openly(r.start(), /JSON/);
  for (const input of ['', 'not json', '[]', '{}', '{"session_id":7}']) assert.equal(r.raw(input).status, 0);
});

test('a forked chat stays on the page of the chat it came from', (t) => {
  const r = rig(t);
  const transcript = path.join(r.dir, 'f.jsonl'), session_id = '22222222-aaaa-bbbb-cccc-000000000000';
  fs.writeFileSync(transcript, `{"type":"derived-from","sessionId":"${session_id}","sessions":[{"type":"claude_code_session","id":"x","via":"compact"},{"type":"claude_code_session","id":"${SID}","via":"fork"}]}\n`);
  const helper = (transcript_path) => r.hook({ session_id, transcript_path, hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: { prompt: 'x' } });
  untouched(r.start({ source: 'fork', session_id, transcript_path: path.join(r.dir, 'not-yet.jsonl') }));
  assert.equal(helper(transcript).out.permissionDecision, 'deny');
  assert.ok(r.start({ source: 'resume', session_id, transcript_path: transcript }).out.additionalContext.includes('# Kites'));
  spawnSync('python3', [CLI, 'decisions', 'use', '--none'], { env: { ...process.env, YOUCODED_DECISIONS_STATE: path.join(r.dir, 'state'), CLAUDE_CODE_SESSION_ID: session_id } });
  untouched(helper(transcript));
});

test('`decisions use` ties the chat the hook then sees', (t) => {
  const r = rig(t, PAGE, { tied: false });
  assert.equal(r.cli('use', path.dirname(r.file)).status, 0);
  assert.ok(r.start().out);
  assert.equal(r.cli('use', '--none').status, 0);
  untouched(r.start());
});
