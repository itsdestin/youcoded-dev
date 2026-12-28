#!/usr/bin/env node
// decisions.mjs — SessionStart, and PreToolUse on Agent|SendMessage|Workflow.
//
// Brings Destin's current decisions about a feature to the chat tied to its page (`review-cards.py decisions use`)
// and to every helper that chat starts. The page and the tie are described at the top of
// scripts/ui-review/deck/decisions.py, the only reader and writer of the page.
//
// It never stops work because it is broken: a missing page, no python, a timeout or any error here lets the call
// through untouched, and tells a tied chat what was not given and how to put it right. An untied chat is left alone in silence.
// Always exit 0.
//
// The text a chat starts with can outgrow what one hook may say, so SessionStart runs this three times, with 1, 2 and 3: each
// prints its own message of the same set, or nothing. Message 1 names the others, and speaks for all when something is broken.
//
// Registered in .claude/settings.json. Tests: node --test .claude/hooks/decisions.test.mjs

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const START_MAX = 9500, MESSAGES = 3;   // Claude Code cuts one hook's text at 10,000 characters
const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'ui-review', 'review-cards.py');
const CHECKER = path.resolve(path.dirname(SCRIPT), 'decision-checker.md');
// His words and every page line but a heading are indented, so no page text can look like these two lines.
const BEGIN = '[Decisions page: start | ', END = '[Decisions page: end]';
const BLOCK = /\n*^\[Decisions page: start \| [^\n]*\n[\s\S]*?^\[Decisions page: end\]$/gm;
const NONE = /^none(?=$|[\s.,;:(])/i;

const READ = 'His own words follow ">". An entry without them is still his decision: he picked, ticked or approved what it says. '
  + 'Lines such as "Approved change:" are text he was shown and approved, not his words; where his own words beside them differ, his words win.';
const now = () => new Date().toLocaleString('sv').slice(0, 16);
const quote = (s) => (/^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replaceAll("'", "'\\''")}'`);
const show = (page, ...parts) => ['python3', SCRIPT, 'decisions', 'show', page, ...parts].map(quote).join(' ');
const context = (event, text) => ({ hookEventName: event, additionalContext: text });
const deny = (why) => ({ hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: why });
const update = (input) => ({ hookEventName: 'PreToolUse', updatedInput: input });

function stateFile(session) {
  const base = process.env.YOUCODED_DECISIONS_STATE
    || path.join(process.env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state'), 'youcoded', 'decision-pages');
  return path.join(base, `${session.replace(/[^\w.-]/g, '-')}.json`);
}

function tiedPage(input) {
  const file = stateFile(input.session_id);
  // A forked chat has a new id but the same work. Its record does not exist yet at SessionStart, so this takes hold at its first
  // helper; until then it has the page its parent was given.
  if (!fs.existsSync(file) && fs.existsSync(input.transcript_path ?? '')) {
    const head = Buffer.alloc(65536), fd = fs.openSync(input.transcript_path, 'r');
    const text = head.toString('utf8', 0, fs.readSync(fd, head));
    fs.closeSync(fd);
    const parent = [...text.matchAll(/"id":"([\w-]+)","via":"fork"/g)].at(-1)?.[1];
    if (parent && fs.existsSync(stateFile(parent))) {
      // WHY a rename: three copies of this hook run at once, and none may read a half-written record.
      fs.copyFileSync(stateFile(parent), `${file}.${process.pid}`); fs.renameSync(`${file}.${process.pid}`, file);
    }
  }
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).page : null;
}

function readPage(file) {
  const r = spawnSync('python3', [SCRIPT, 'decisions', 'show', file, '--json'], { encoding: 'utf8', timeout: 5000, killSignal: 'SIGKILL', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(r.error?.message || r.stderr.trim().split('\n').at(-1) || `python3 ended with ${r.status ?? r.signal}`);
  const page = { file, ...JSON.parse(r.stdout) };
  page.text = (ids) => [page.head, ...new Set(['everywhere', ...ids].flatMap((id) => page.parts.filter((p) => p.id === id).map((p) => p.text)))].join('\n');
  page.list = page.parts.filter((p) => p.id !== 'unsorted').map((p) => `${p.id} | ${p.name}`).join('\n');
  return page;
}

/** A text cut into pieces of at most `max`, near the end at a line break or else a space; joined again they are the text. */
function cut(text, max) {
  const out = [];
  while (text.length > max) {
    const at = ['\n', ' '].map((c) => text.lastIndexOf(c, max - 1)).find((i) => i > max / 2) ?? max - 1;
    out.push(text.slice(0, at + 1)); text = text.slice(at + 1);
  }
  return [...out, text];
}

const names = (parts) => parts.slice(0, 10).map((p) => p.id).join(', ') + (parts.length > 10 ? ` and ${parts.length - 10} more` : '');

/** The messages a chat starts with. The part being worked on comes first, then `everywhere`, then any other current part. */
function startTexts(page) {
  const current = page.parts.filter((p) => p.state === 'current' && p.id !== 'unsorted' && p.id !== 'everywhere');
  const wanted = [...current.slice(0, 1), ...page.parts.filter((p) => p.id === 'everywhere'), ...current.slice(1)];
  const intro = (head, missing, others) => [
    ...(missing.length ? [`NOT GIVEN, for lack of room, though current: ${names(missing)}. Before working on one, print it: ${show(page.file)} <part>`] : []),
    `Decisions page for this chat${others.length ? `, message 1 of ${others.length + 1}` : ''}, copied ${now()} from ${page.file}. If this chat holds several copies, the latest one wins.`,
    ...others.map((o, i) => `Message ${i + 2} holds: ${names(o)}. If you do not see it, print it: ${show(page.file, ...o.slice(0, 10).map((p) => p.id))}`),
    `What Destin decided. ${READ} Build to it. ` + 'To start a helper, put a line "Decisions: <part>[, <part>]" or "Decisions: none" in its prompt; the parts are then added for you. '
      + `Print any part before working on it: ${show(page.file)} <part>`,
    'Before Destin sees finished work on these parts (a specification, deck, drawing or screen), start a fresh helper on opus that did not make it: '
      + `"Follow ${CHECKER}", where the work is, and "Decisions: <every part it touches>". Give it no account of the work. `
      + 'It must answer for every decision number. Have each contradicted or missing one fixed, then have the same helper check those again. '
      + 'After two checks, tell Destin what is still wrong; never call the work finished without saying so. A lookup or a question needs no check.',
    `Answers of his not filed under a part yet: ${page.unfiled}.${page.unfiled ? ` Read them: ${show(page.file, 'unsorted')}` : ''}`,
    '', head,
  ].join('\n');
  const later = (n, of) => `Decisions page for this chat, message ${n} of ${of}, copied ${now()} from ${page.file}. Message 1 says how to use it.`;
  const short = `${page.head.split('\n').slice(0, 2).join('\n')}\nThe list of parts is too long to show here; print it: ${show(page.file)}`;
  const room = Array(MESSAGES).fill(START_MAX - later(MESSAGES, MESSAGES).length - 1);
  const least = (head) => START_MAX - intro(head, wanted, []).length - 1;
  const head = least(page.head) > 0 ? page.head : short;
  room[0] = least(head);

  const boxes = room.map(() => []), missing = [];
  const put = (n, part, text) => { boxes[n].push({ part, text }); room[n] -= text.length + 1; };
  for (const p of wanted) {
    const n = room.findIndex((r) => p.text.length < r);
    const free = boxes.flatMap((b, i) => (i && !b.length ? [i] : []));
    const pieces = n < 0 && free.length && p.text.length > room[free[0]] ? cut(p.text, room[free[0]] - 200) : [];
    if (n >= 0) put(n, p, p.text);
    else if (pieces.length && pieces.length <= free.length) pieces.forEach((t, i) => put(free[i], p, `(Piece ${i + 1} of ${pieces.length} of the part "${p.id}", cut only to fit; read them as one text.)\n${t}`));
    else missing.push(p);
  }
  // What names the other messages is not in `least`, so a part that no longer fits beside it moves out, never off the end unseen.
  const used = () => boxes.slice(1).filter((b) => b.length);
  const first = () => [intro(head, missing, used().map((b) => b.map((x) => x.part))), ...boxes[0].map((x) => x.text)].join('\n');
  while (first().length > START_MAX && boxes[0].length) {
    const { part, text } = boxes[0].pop();
    const n = room.findIndex((r, i) => i && text.length < r);
    if (n > 0) put(n, part, text); else missing.push(part);
  }
  return [first(), ...used().map((b, i) => [later(i + 2, used().length + 1), ...b.map((x) => x.text)].join('\n'))];
}

/** What the `Decisions:` lines ask for. `found` is false when there is no such line. */
function asked(text, re, page) {
  const values = [...text.matchAll(re)].map((m) => m[1].trim()).filter(Boolean);
  const ids = values.filter((v) => !NONE.test(v)).flatMap((v) => v.split(',')).map((v) => v.replace(/[`"'*<>[\]]|\.\s*$/g, '').trim()).filter(Boolean);
  const known = (id) => page.parts.some((p) => p.id === id);
  return { found: values.length > 0, parts: [...new Set(ids.filter(known))], unknown: ids.filter((id) => !known(id)) };
}
const LINE = /^[ \t]*\**Decisions:\**[ \t]*(.*)$/gm;

/** The text with the named parts at its end, once: an earlier copy, passed on by a helper, is taken out first. */
function withParts(text, parts, page) {
  return `${text.replace(BLOCK, '')}\n\n${BEGIN}parts: ${parts.join(', ')} | copied ${now()} | ${page.file}]\n`
    + `What Destin decided about this work. ${READ} ` + 'Where your task disagrees with it, follow this and say so in your report. If you hold several copies, the latest one wins.\n'
    + `${page.text(parts)}\n${END}`;
}

const HOW = 'Decisions: <part>[, <part>]';
const NONE_IS = 'If the work touches any part below, name it, however small the task. "Decisions: none" is right only for a small lookup about none of them, or for a fresh reader or tester who must stay uninformed.';

function onAgent(input, page) {
  if (typeof input.prompt !== 'string' || !page.list) return null;
  const a = asked(input.prompt.replace(BLOCK, ''), LINE, page);
  if (a.found && !a.unknown.length) return a.parts.length ? update({ ...input, prompt: withParts(input.prompt, a.parts, page) }) : null;
  return deny(`${a.found ? `There is no part "${a.unknown[0]}" on the decisions page.` : 'This chat works from a decisions page, so a helper needs to be told which part of it applies.'}`
    + ` Put this on a line of its own in the prompt, then start the helper again:\n${HOW}\n`
    + `Everything Destin decided about those parts is then added word for word; do not copy it in yourself. ${NONE_IS}\nParts:\n${page.list}`);
}

function onMessage(input, page) {
  if (typeof input.message !== 'string') return null;
  const a = asked(input.message.replace(BLOCK, ''), LINE, page);
  if (!a.parts.length && !a.unknown.length) return null;
  // A bare name can be another session's, so only an agent id counts as a helper of this chat.
  if (input.recipient_kind ? input.recipient_kind !== 'agent' : !/^a([\w-]*-)?[0-9a-f]{12,}$/.test(input.to)) {
    return context('PreToolUse', `No decisions were added to that message: "${input.to}" may be another session. If it is a helper of yours, send again to its agent id.`);
  }
  if (!a.parts.length) return context('PreToolUse', `No decisions were added to that message: there is no part "${a.unknown[0]}". Parts:\n${page.list}`);
  const message = withParts(input.message, a.parts, page);
  return update({ ...input, message, ...(input.content === input.message ? { content: message } : {}) });
}

function onWorkflow(input, page, cwd) {
  let script = input.script;
  if (input.scriptPath) script = fs.readFileSync(path.resolve(cwd || '.', input.scriptPath), 'utf8');
  if (typeof script !== 'string' || !page.list) return null;
  const a = asked(script, /Decisions:[ \t]*([^\n\\`'"]*)/g, page);
  const how = 'Write "// Decisions: <part>[, <part>]" in the script and put ${args.decisions} in the prompt of every agent that needs it; '
    + `the text of those parts is passed in for you as args.decisions. ${NONE_IS}\nParts:\n${page.list}\nTo read a part yourself: ${show(page.file)} <part>`;
  if (!a.found) return deny(`This chat works from a decisions page, and the agents of a workflow are given none of it unless the script says so. ${how}`);
  if (!a.parts.length) return a.unknown.length ? context('PreToolUse', `No decisions were passed to that workflow: there is no part "${a.unknown[0]}". ${how}`) : null;
  const args = input.args ?? {};
  if (typeof args !== 'object' || Array.isArray(args) || !/\bargs\b[\s\S]*\bdecisions\b|\bdecisions\b[\s\S]*\bargs\b/.test(script)) {
    return context('PreToolUse', `No decisions were passed to that workflow: it needs args to be an object (or absent) and a script that uses args.decisions. ${how}`);
  }
  return update({ ...input, args: { ...args, decisions: page.text(a.parts) } });
}

/** What to tell a tied chat when nothing could be given, or null when nothing was asked for. */
function broken(input, file, why) {
  const { prompt, message, script } = input.tool_input ?? {}, text = [prompt, message, script].find((t) => typeof t === 'string') ?? '';
  const values = [...text.replace(BLOCK, '').matchAll(/^[ \t/*]*Decisions:\**[ \t]*(.*)$/gm)].map((m) => m[1]);
  const start = input.hook_event_name === 'SessionStart';
  if (!start && (values.length ? values.every((v) => NONE.test(v)) : input.tool_name === 'SendMessage')) return null;
  const what = start ? 'This chat was started' : { Agent: 'That helper was started', SendMessage: 'That message was sent', Workflow: 'That workflow was started' }[input.tool_name];
  if (!what) return null;
  const page = file ?? '<deck>', use = (x) => ['python3', SCRIPT, 'decisions', 'use'].map(quote).join(' ') + ` ${x}`;
  return context(start ? 'SessionStart' : 'PreToolUse', `${what} WITHOUT what Destin decided about this feature: the decisions page ${file ? `${file} ` : ''}could not be read (${why}).\n`
    + `Put it right before going on. See what is wrong: ${file ? show(page) : `python3 ${quote(SCRIPT)} decisions show <deck>`}   If it names a line, repair that line and never his words (git may hold an earlier copy). `
    + `If the page moved, or the record of which page this chat is on is damaged: ${use('<deck>')}   If this chat no longer works on that feature: ${use('--none')}\n`
    + (start ? 'Then read it with `decisions show`. ' : 'Then send the helper a message with its "Decisions: <part>" line, or start it again. ')
    + 'If you cannot put it right, tell Destin that this work goes on without his decisions.');
}

let input, file;
try {
  input = JSON.parse(fs.readFileSync(0, 'utf8'));
  file = input.session_id ? tiedPage(input) : null;
  if (file) {
    const on = { Agent: onAgent, SendMessage: onMessage, Workflow: onWorkflow }[input.tool_name], start = input.hook_event_name === 'SessionStart';
    const page = start || on ? readPage(file) : null;
    const text = start ? startTexts(page)[(Number(process.argv[2]) || 1) - 1] : null;
    const out = start ? text && context('SessionStart', text) : on?.(input.tool_input ?? {}, page, input.cwd);
    if (out) fs.writeFileSync(1, JSON.stringify({ hookSpecificOutput: out }));
  }
} catch (e) {
  const why = String(e.message).split('\n')[0].slice(0, 300);
  try {
    const out = typeof input?.session_id === 'string' && fs.existsSync(stateFile(input.session_id)) && !(Number(process.argv[2]) > 1) ? broken(input, file, why) : null;
    if (out) fs.writeFileSync(1, JSON.stringify({ hookSpecificOutput: out }));
    else if (!file) process.stderr.write(`decisions hook: nothing was added (${why})\n`);
  } catch { /* no one to tell */ }
}
