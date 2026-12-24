#!/usr/bin/env node
// What has Destin already answered about this? Searches every review-deck answers file.
//
//   node scripts/find-answers.mjs <words…> [--limit 8] [--json]
//
// WHY (Destin, 2026-12-21, workflow-review deck G-4 "Follow it and tell me"): his answers sit in ~1,000
// files, many on branches that have not merged, so chats asked him the same thing again. This looks in
// this worktree AND every other session's active decks. Newest first within equally good matches,
// because a later answer replaces an earlier one. Read-only.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ANSWERS = /\.answers(\.[^/]*)?\.json$/;
const SKIP = new Set(['preview', 'pictures', 'runs', 'node_modules', '.git']);
const text = v => (typeof v === 'string' ? v.trim() : '');
const readJson = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

function walk(dir, out = []) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of entries) {
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(path.join(dir, e.name), out); }
    else if (ANSWERS.test(e.name)) out.push(path.join(dir, e.name));
  }
  return out;
}

/** The deck as he saw it when that record exists; otherwise the spec as it is now. */
function specFor(file, answers) {
  const stem = file.replace(ANSWERS, '');
  const sha = text(answers.built?.spec_sha256).slice(0, 12);
  return (sha && readJson(`${stem}.as-built.${sha}.json`)) || readJson(`${stem}.json`) || {};
}

/** The reasons shown under the option he picked: often the only place its subject is named. */
export function pickedReasons(step, a) {
  const ids = a.v === 'pick' ? [a.pick] : a.v === 'picks' ? a.picks ?? [] : [];
  return [...(step?.options ?? []), ...(step?.variants ?? [])].filter(c => ids.includes(c.id))
    .flatMap(c => [c.pros, c.cons, c.desc].flat()).map(text).filter(Boolean);
}

/** What he said on one step, in words. '' when he said nothing (skipped or only looked). */
export function answerWords(step, a) {
  const choices = [...(step?.options ?? []), ...(step?.variants ?? [])];
  const label = id => text(choices.find(c => c.id === id)?.label) || id;
  const said = [];
  if (a.v === 'pick' && a.pick) said.push(`picked "${label(a.pick)}"`);
  else if (a.v === 'picks') said.push(`picked ${(a.picks ?? []).map(p => `"${label(p)}"`).join(', ')}`);
  else if (a.v === 'yes') said.push(text(step?.yes) || 'yes');
  else if (a.v === 'no') said.push(text(step?.no) || 'no');
  if (text(a.text)) said.push(`wrote "${text(a.text)}"`);
  if (text(a.note)) said.push(`"${text(a.note)}"`);
  for (const [row, words] of Object.entries(a.changes ?? {})) {
    const call = text((step?.calls ?? []).find(c => c.id === row)?.call);
    if (text(words)) said.push(`on "${call || row}": "${text(words)}"`);
  }
  for (const m of a.marks ?? []) if (text(m?.text)) said.push(`on the picture: "${text(m.text)}"`);
  return said.join('; ');
}

export function collect(files) {
  const found = new Map();
  for (const file of files) {
    const answers = readJson(file);
    if (!answers || typeof answers.answers !== 'object' || !answers.answers) continue;
    const spec = specFor(file, answers);
    const when = text(answers.submitted);
    const add = (id, step, said, reasons = []) => {
      if (!said) return;
      const question = text(step?.headline) || text(step?.page) || id;
      const key = `${answers.deck}|${id}|${said}`; // the same file is present in many worktrees
      if (found.has(key) && found.get(key).when >= when) return;
      const about = [spec.title, step?.surface, question, step?.proposal, ...(step?.calls ?? []).map(c => c?.call), ...reasons, said].map(text).join(' ').toLowerCase();
      const list = (step?.calls ?? []).map(c => text(c?.call)).filter(Boolean).concat(reasons);
      found.set(key, { list, when, deck: text(spec.title) || text(answers.deck), id, question, said, submitted: Boolean(when), file, about });
    };
    const steps = Array.isArray(spec.steps) ? spec.steps : [];
    for (const [id, a] of Object.entries(answers.answers)) {
      if (a && typeof a === 'object') { const step = steps.find(s => s?.id === id); add(id, step, answerWords(step, a), pickedReasons(step, a)); }
    }
    for (const [id, note] of Object.entries(answers.pageNotes ?? {})) add(`page ${id}`, steps.find(s => s?.id === id), text(note) && `"${text(note)}"`);
    if (text(answers.notes)) add('general note', null, `"${text(answers.notes)}"`);
  }
  return [...found.values()];
}

export function search(rows, words) {
  const wanted = words.map(w => w.toLowerCase()).filter(Boolean);
  return rows.map(r => ({ ...r, hits: wanted.filter(w => r.about.includes(w)).length })).filter(r => r.hits)
    .sort((a, b) => b.hits - a.hits || b.when.localeCompare(a.when));
}

export function answerFiles(root) {
  // The primary checkout is git's first worktree; the other sessions' folders sit under it.
  let primary = root;
  try { primary = execFileSync('git', ['-C', root, 'worktree', 'list', '--porcelain'], { encoding: 'utf8' }).split('\n')[0].replace(/^worktree /, ''); } catch { /* not a checkout: search here only */ }
  const sessions = path.join(primary, 'worktrees', 'sessions');
  const others = fs.existsSync(sessions) ? fs.readdirSync(sessions).map(s => path.join(sessions, s, 'docs', 'active')) : [];
  return [...new Set([path.join(root, 'docs'), ...others].flatMap(d => walk(d)))];
}

function main(args) {
  let limit = 8, json = false; const words = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--limit') { limit = Number(args[++i]); if (!Number.isInteger(limit) || limit < 1) throw new Error('--limit needs a whole number'); }
    else if (args[i] === '--json') json = true;
    else if (args[i].startsWith('--')) throw new Error(`Unknown option: ${args[i]}`);
    else words.push(...args[i].split(/\s+/));
  }
  if (!words.length) throw new Error('Usage: node scripts/find-answers.mjs <words…> [--limit 8] [--json]');
  const files = answerFiles(fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, ''));
  const all = search(collect(files), words), shown = all.slice(0, limit);
  if (json) { console.log(JSON.stringify(shown.map(({ about, ...r }) => r), null, 2)); return; }
  for (const r of shown) {
    // A "yes" or a pick says little without the lines he agreed to, so show the ones that match.
    const lines = r.list.filter(l => words.some(w => l.toLowerCase().includes(w.toLowerCase()))).slice(0, 3).map(l => `     - ${l}\n`).join('');
    console.log(`${r.when.slice(0, 10) || 'NOT SUBMITTED'} · ${r.deck} · ${r.id} (${r.hits}/${words.length} words)\n  Q: ${r.question}\n${lines}  A: ${r.said}\n  ${r.file}\n`);
  }
  console.log(`${shown.length} of ${all.length} matches, from ${files.length} answers files. Decks only: for something he said in chat, use the chatsearch skill.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(`find-answers: ${e.message}`); process.exitCode = 1; }
}
