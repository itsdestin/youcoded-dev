#!/usr/bin/env node
// audit-anchors.mjs — the deterministic mechanical pass for /audit.
//
// Harvests machine-checkable anchors from three places and verifies each
// against the working tree:
//   1. `verify:` blocks in .claude/rules/*.md frontmatter (schema: .claude/rules/README.md)
//   2. `<!-- verify: {"path": "...", "contains": "..."} -->` HTML comments in depth docs
//   3. every backtick path in docs/MAP.md's table
// Also enforces the knowledge-mgmt store budgets (spec principle 5), checks that
// every rule's `paths:` glob still matches at least one git-tracked file, and
// computes the diff scope: which subsystems changed since the last audit report's
// verified_shas frontmatter.
//
// Usage:
//   node scripts/audit-anchors.mjs                 human-readable; exit 1 on any failure
//   node scripts/audit-anchors.mjs --json          machine-readable (for the /audit agent)
//   node scripts/audit-anchors.mjs --no-diff       skip the git diff-scope computation
//   node scripts/audit-anchors.mjs --root <dir>    workspace root (default: this script's parent
//                                                  dir — pass explicitly when running from a
//                                                  worktree, which has no sub-repo clones)
//
// Tests: node --test scripts/audit-anchors.test.mjs

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// WHY read workspace-repos.json (X-2, 2026-11-27): one repo list for every script, instead of a copy here that drifts.
export const REPOS = Object.keys(JSON.parse(fs.readFileSync(new URL('./workspace-repos.json', import.meta.url), 'utf8'))).filter(k => k !== 'workspace');

// A workspace WORKTREE holds no sub-repo clones — `youcoded/` and friends are gitignored
// directories of the MAIN checkout — so every `youcoded/...` anchor and MAP path read
// "missing" there, and sessions worked around it by symlinking the clones in. That is
// how a symlink got committed and clobbered the real clone on 2026-08-28
// (docs/PITFALLS.md). Resolve sub-repos from the main checkout instead:
// `git rev-parse --git-common-dir` names the main checkout's .git from any worktree.

// WHY (2026-09-03): this script is normally run in the SHARED youcoded-dev checkout,
// where concurrent sessions leave in-flight work uncommitted. Their half-written rule
// or MAP row points at code that only exists on their branch, so it fails HERE while
// CI — which only ever sees committed files — stays green. Without this note the
// closing line reads "confirmed drift; fix now", and the obvious "fix" is deleting a
// colleague session's uncommitted file. That has already happened once in this
// workspace (2026-08-27, a teammate's rule-file edit was wiped).
export function uncommittedPaths(root, runner = execFileSync) {
  try {
    return runner('git', ['-C', root, 'status', '--porcelain'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n')
      .map(l => l.slice(3).trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

const subRepoRootCache = new Map();
/** Commits this checkout is behind its remote default branch, or 0 when that cannot be
 *  told (no git, no remote, a detached build). Never throws: the auditor's job is the
 *  audit, and a missing git is not an audit failure. */
function behindCount(root) {
  try {
    const out = execFileSync('git', ['-C', root, 'rev-list', '--count', 'HEAD..origin/master'],
      { timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    return /^\d+$/.test(out) ? Number(out) : 0;
  } catch { return 0; }
}

/** Worktrees holding work that exists on this disk only, and whose session has gone
 *  quiet. Reported as a WARNING, never a failure: a session editing files right now is
 *  legitimately dirty, and a red audit that everyone learns to ignore is worse than no
 *  check at all.
 *
 *  WHY this exists: on 2026-09-09 a finished, review-clean implementation sat
 *  uncommitted for 14 hours because its session was interrupted before it could ask to
 *  commit. Its branch had ZERO commits and no upstream, so the wrap-up branch sweep —
 *  which reads refs, not working trees — reported nothing to push. Eight other session
 *  worktrees were in the same state. Roadmap item since 2026-09-01; the ref sweeps it
 *  assumed were enough are structurally blind to it.
 *
 *  Idleness is measured from the newest evidence of work: the newest mtime among the
 *  uncommitted files, or the tip commit date when the work is committed but unpushed.
 *  Never throws — a missing git is not an audit failure. */
export function strandedWorktrees(root, { now = Date.now(), idleHours = 24 } = {}) {
  const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args],
    { encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  let listed;
  try { listed = git(root, 'worktree', 'list', '--porcelain'); } catch { return []; }

  const worktrees = [];
  for (const block of listed.split(/\n\n+/)) {
    const wt = /^worktree (.+)$/m.exec(block)?.[1];
    if (!wt) continue;
    const branch = /^branch refs\/heads\/(.+)$/m.exec(block)?.[1] ?? null;
    worktrees.push({ path: wt, branch });
  }

  const out = [];
  for (const { path: wt, branch } of worktrees) {
    let dirty = [];
    try {
      dirty = git(wt, 'status', '--porcelain', '-z', '--untracked-files=all')
        .split('\0').map(l => l.slice(3)).filter(Boolean);
    } catch { continue; }

    // Unpushed = commits no REMOTE REF can reach. `--not --remotes` asks exactly
    // that, of every remote-tracking ref at once.
    //
    // WHY not the upstream, and why not origin/master (2026-09-10): both were the
    // old test, and both lie in the same direction — they report backed-up work as
    // lost. `git push origin <branch>` without `-u` pushes everything and sets NO
    // upstream, so the fallback measured "commits past master" on a branch that was
    // fully on the server. Measured that day: 77 branches across three repos looked
    // unpushed, every one already on the server byte-identical; one of them sat 7
    // commits past master and would have been reported as 7 lost commits. A check
    // that cries wolf is worse than none — real stranded work is invisible inside
    // dozens of false alarms, which is the failure this check exists to prevent.
    let unpushed = 0;
    try {
      const n = git(wt, 'rev-list', '--count', 'HEAD', '--not', '--remotes');
      if (/^\d+$/.test(n)) unpushed = Number(n);
    } catch { /* unborn branch, or no remote configured — nothing countable */ }
    if (!dirty.length && !unpushed) continue;

    let newest = 0;
    for (const rel of dirty) {
      // lstat, not stat: a dangling symlink is still evidence of recent work.
      try { newest = Math.max(newest, fs.lstatSync(path.join(wt, rel)).mtimeMs); } catch { /* raced away */ }
    }
    if (unpushed) {
      try { newest = Math.max(newest, Number(git(wt, 'log', '-1', '--format=%ct')) * 1000); } catch { /* empty branch */ }
    }
    // No readable timestamp at all: say nothing rather than invent an age.
    if (!newest) continue;

    const idle = (now - newest) / 3600_000;
    if (idle >= idleHours) {
      out.push({ path: wt, branch, dirtyFiles: dirty.length, unpushedCommits: unpushed,
                 idleHours: Math.round(idle) });
    }
  }
  return out.sort((a, b) => b.idleHours - a.idleHours);
}

export function subRepoRoot(root) {
  if (subRepoRootCache.has(root)) return subRepoRootCache.get(root);
  // COUNT the repos, never "does it have any".
  //
  // The all-or-nothing test was wrong for the commonest worktree shape there is: the
  // perf rig needs `youcoded` present, and .gitignore explicitly contemplates linking
  // it in. One symlink made `some(...)` true, the fallback never fired, and the other
  // FOUR repos' anchors were reported as confirmed drift — measured 2026-09-10 in a
  // real rig worktree at 429/446 anchors and 551/585 MAP paths, 51 false failures.
  // A check that cries wolf is worse than no check: the audit's own banner says every
  // failure above is confirmed drift, so a reader either believes 51 lies or learns to
  // skim the whole report.
  //
  // Resolving to whichever checkout holds MORE of them is right in every direction: a
  // main checkout with all five keeps itself, a bare worktree falls back, and a
  // partially-linked worktree falls back to the fuller copy — which is where its own
  // symlink already pointed.
  const have = (dir) => REPOS.filter(r => fs.existsSync(path.join(dir, r, '.git'))).length;
  const mine = have(root);
  let resolved = root;
  if (mine < REPOS.length) {
    try {
      const common = execFileSync('git', ['-C', root, 'rev-parse', '--git-common-dir'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      const main = path.resolve(root, common, '..');
      if (main !== root && have(main) > mine) resolved = main;
    } catch { /* not a git checkout — keep root; the globs will visibly match nothing */ }
  }
  subRepoRootCache.set(root, resolved);
  return resolved;
}
// The directory a workspace-relative path resolves against: sub-repo paths against the
// clone location, everything else (docs/, .claude/, cards/) against the checkout itself.
export function baseFor(root, rel) {
  const repo = rel.split('/')[0];
  if (!REPOS.includes(repo)) return root;
  // WHY per repo (2026-09-16): a session worktree carries the ONE repo it works on, at
  // the commit its branch is about, while the shared checkout holding all five can be
  // hundreds of commits stale. Resolving every repo path from the fuller copy reported
  // 49 "missing" MAP paths and 10 broken anchors that all exist on master — noise in the
  // one check whose banner says every failure is confirmed drift. A repo the worktree
  // has is audited where it is; only the repos it lacks fall back.
  if (fs.existsSync(path.join(root, repo, '.git'))) return root;
  return subRepoRoot(root);
}
// Dirs swept for <!-- verify: --> doc anchors. docs/archive is excluded (dead docs
// carry no live claims); node_modules is skipped by the walker.
export const DOC_DIRS = ['docs', 'youcoded/docs', 'wecoded-marketplace/docs'];
// Store budgets from the knowledge-mgmt spec, principle 5.
export const BUDGETS = { ruleBodyWords: 600, pitfallsWords: 2500, eagerTokens: 10000 };

// ---------- parsers (pure, no I/O) ----------

// Minimal parser for the exact rule-frontmatter shape pinned in .claude/rules/README.md.
// Deliberately NOT a general YAML parser: unknown top-level keys are ignored. Fail-loud
// guarantee: an off-schema `paths:`/`verify:` line (e.g. inline-flow YAML like
// `paths: ["a/**"]`) is collected in `errors` — main() reports each as a failed anchor
// and skips the rule, so a creatively-formatted rule can never silently pass with its
// anchors unchecked or get misclassified as eager.
export function parseRuleFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const out = { paths: [], last_verified: null, verify: [], errors: [] };
  let section = null; // 'paths' | 'verify' | null
  for (const raw of m[1].split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    if (!line) continue;
    if (/^\s*#/.test(line)) continue; // full-line YAML comments are fine anywhere
    // section headers may carry a trailing # comment (the README's schema example does)
    if (/^paths:\s*(#.*)?$/.test(line)) { section = 'paths'; continue; }
    if (/^verify:\s*(#.*)?$/.test(line)) { section = 'verify'; continue; }
    // Fail loud on inline-flow YAML (`paths: ["a/**"]`, `verify: [{...}]`): silently
    // parsing it as "no paths, no anchors" would skip every check for the rule with exit 0.
    const inline = line.match(/^(paths|verify):\s*(\S.*)$/);
    if (inline) {
      out.errors.push(`off-schema ${inline[1]}: line ("${line}") — use the block-list form pinned in .claude/rules/README.md`);
      section = null;
      continue;
    }
    const lv = line.match(/^last_verified:\s*(\S+)/);
    if (lv) { out.last_verified = lv[1]; section = null; continue; }
    if (/^\S/.test(line)) { section = null; continue; } // any other top-level key
    if (section === 'paths') {
      // quoted value (comment-safe) or first bare token
      const pm = line.match(/^\s+-\s+(?:"([^"]+)"|(\S+))/);
      if (pm) { out.paths.push(pm[1] ?? pm[2]); continue; }
      // anything else indented here (e.g. inline-flow `  ["a/**"]`) would silently
      // yield zero paths and misclassify the rule as eager — fail loudly instead
      out.errors.push(`off-schema paths entry ("${line.trim()}") — use the "- <glob>" block-list form pinned in .claude/rules/README.md`);
      continue;
    }
    if (section === 'verify') {
      // quoted value (allows spaces in the path) or first bare token
      const item = line.match(/^\s+-\s+(path|test):\s*(?:"([^"]+)"|(\S+))/);
      if (item) { out.verify.push({ [item[1]]: item[2] ?? item[3] }); continue; }
      const cont = line.match(/^\s+contains:\s*(?:"(.*)"|(.+))$/);
      if (cont && out.verify.length) {
        out.verify[out.verify.length - 1].contains = cont[1] ?? cont[2];
        continue;
      }
      // a typo'd key (`- file: x.ts`) or an orphaned `contains:` would silently drop
      // the anchor — the exact fail-loud hole, one level down. Fail loudly instead.
      out.errors.push(`off-schema verify entry ("${line.trim()}") — expected "- path:", "- test:", or a "contains:" continuation (schema: .claude/rules/README.md)`);
    }
  }
  return out;
}

// Strips markdown code — fenced blocks (``` / ~~~) and inline `code` spans — so that
// docs which TEACH the anchor syntax don't self-report as drift. A real anchor is an
// HTML comment in rendered prose; an anchor shown inside a code fence or `inline code`
// is documentation of the format, not a live claim. (Found via the Phase-3 integration
// run: the audit-rebuild plan reproduces this file's source, and every example anchor
// inside its ```js fences and `inline` spans was harvested as a bogus failing claim.)
function stripMarkdownCode(text) {
  const out = [];
  let fence = null; // { char, len } while inside a fenced block
  for (const line of text.split(/\r?\n/)) {
    if (fence) {
      const close = line.match(/^\s{0,3}(`{3,}|~{3,})\s*$/);
      if (close && close[1][0] === fence.char && close[1].length >= fence.len) fence = null;
      continue; // drop everything inside the fence, plus the fence lines themselves
    }
    const open = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (open) { fence = { char: open[1][0], len: open[1].length }; continue; }
    // remove inline code spans (matching backtick runs) from this prose line
    out.push(line.replace(/(`+)[\s\S]*?\1/g, ''));
  }
  return out.join('\n');
}

// Depth docs pin individual claims with a trailing HTML comment:
//   <!-- verify: {"path": "x.ts", "contains": "regex"} -->  or  {"test": "x.test.ts"}
// JSON on purpose — deterministic to parse, impossible to half-match. A comment that
// LOOKS like an anchor but fails JSON.parse is returned as {malformed} so the checker
// fails it loudly instead of dropping the claim. Code (fences/inline spans) is stripped
// first so example anchors in docs that document the format aren't mistaken for claims.
// `marker` is the word before the colon: 'verify' (depth docs, this script) or 'claim'
// (the retired roadmap's reports; nothing reads claim: since the work cards replaced it on
// 2026-10-15, kept so old reports' anchors stay invisible to the verify: pass). The default
// keeps every existing caller as is. A broken verify: is doc drift and fails CI; a broken
// claim: was an item to re-verify and must NOT — which is why they are different words.
export function harvestDocAnchors(text, marker = 'verify') {
  const anchors = [];
  const re = new RegExp(`<!--\\s*${marker}:\\s*(\\{[\\s\\S]*?\\})\\s*-->`, 'g');
  for (const m of stripMarkdownCode(text).matchAll(re)) {
    try { anchors.push(JSON.parse(m[1])); }
    catch { anchors.push({ malformed: m[1] }); }
  }
  return anchors;
}

// Every backtick-quoted path inside MAP's table rows (lines starting with '|').
// Cells with prose ("manual (visual)") have no backticks; rule names have no '/';
// paths with spaces are not paths.
//
// Skipped: anything that isn't repo-relative. MAP's "On-disk state" table names
// runtime locations the app writes on a user's machine (`~/.youcoded/config.json`,
// `<project>/.youcoded/artifacts.json`) — resolving those against the workspace root
// would report every one of them missing and drown the real failures. Their drift
// protection is the table's "Defined in" column, which IS a repo path and is checked.
const REPO_RELATIVE = (p) => !/^[~/<]/.test(p);

export function harvestMapPaths(text) {
  const paths = new Set();
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('|')) continue;
    for (const m of line.matchAll(/`([^`]+)`/g)) {
      const p = m[1];
      if (p.includes('/') && !p.includes(' ') && REPO_RELATIVE(p)) paths.add(p);
    }
  }
  return [...paths];
}

// Workspace scripts named in LIVE instructions — skills, slash commands, CLAUDE.md — must
// exist. WHY (2026-09-26): the /ui-review skill still sent sessions to a deleted
// `scripts/ui-review/run-review.sh` after the sweep was retired; MAP paths were checked, the
// skill that a session actually follows was not, and only a hand search caught it. A line
// that says the script is retired/deleted/archived is history, not an instruction.
export function harvestScriptPaths(text) {
  const paths = new Set();
  for (const line of text.split(/\r?\n/)) {
    if (/\b(retired|deleted|archived|removed)\b/i.test(line)) continue;
    for (const m of line.matchAll(/(?<![\w./-])(scripts\/[\w./-]+\.(?:sh|mjs|js|py))\b/g)) paths.add(m[1]);
  }
  return [...paths];
}

// Just enough glob for the rules' paths: frontmatter: ** crosses slashes, * doesn't.
// WHY `**/` is "zero or more folders" (2026-09-16): it used to compile to `.*/`, which
// needs at least one folder in front — so `**/docs/*/plans/**` could never match the
// workspace's own top-level `docs/`, and the audit called any such glob "matching
// nothing". That is how gitignore and Claude Code read `**/`, and it is what lets a
// rule cover the workspace root and a worktree with one glob.
export function globToRegex(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; }
        else { re += '.*'; i++; }
      } else re += '[^/]*';
    } else if ('.+?^${}()|[]\\'.includes(c)) re += '\\' + c;
    else re += c;
  }
  return new RegExp('^' + re + '$');
}

// Claude Code parses rule frontmatter as REAL YAML. `parseRuleFrontmatter` above is
// line-based and much more forgiving, so the two can disagree — and when the strict
// parser throws, the rule loses its `paths:` and Claude Code loads it EAGERLY on
// every session, which is the opposite of what a path-scoped rule is for.
//
// WHY this guard exists, measured 2026-08-31 with .claude/hooks/instructions-log.sh:
// harness-tools.md and native-permissions.md had been loading at turn zero of every
// session for months (four separate sightings, "cause unexplained" in two
// retrospectives). Cause: `contains: "specialist\?: string"` — a regex escape inside
// a DOUBLE-QUOTED YAML scalar. YAML allows only a fixed escape set there, so `\?`,
// `\(`, `\|` are parse errors that take the whole frontmatter down. The audit never
// noticed because its own parser read the paths fine. ~1,400 words rode every
// session, and the eager-token budget under-reported by that much.
//
// The fix at the edit site is a character class — `[?]`, `[(]`, `[|]` — which is
// backslash-free, valid YAML, and the same regex. This stays dependency-free by
// checking exactly that failure class rather than parsing YAML.
const YAML_LEGAL_ESCAPE = /[0abtnvfre "\/\\N_LP\tx]/;   // the escapes YAML allows in "..."
export function yamlUnsafeFrontmatter(rules) {
  const out = [];
  for (const rule of rules) {
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(rule.text || '');
    if (!fm) continue;
    for (const line of fm[1].split('\n')) {
      for (const m of line.matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
        for (const esc of m[1].matchAll(/\\(.)/g)) {
          if (!YAML_LEGAL_ESCAPE.test(esc[1])) {
            out.push({
              rule: rule.name, file: rule.file,
              reason: `illegal YAML escape \\${esc[1]} in a double-quoted scalar `
                + `(${line.trim()}) — use a character class like [${esc[1]}] instead; `
                + 'a frontmatter YAML error makes Claude Code load this rule EAGERLY',
            });
          }
        }
      }
    }
  }
  return out;
}

export function countBodyWords(text) {
  const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
  return (body.match(/\S+/g) || []).length;
}

// ---------- word-budget ratchet (hygiene audit 2026-12-09) ----------
//
// WHY: the per-rule budget above is only a WARNING, and CLAUDE.md had no budget at all, so every rule
// file and CLAUDE.md drifted upward one reasonable sentence at a time (CLAUDE.md ~3,800 words against a
// 1,800 target). A ratchet fixes that without forcing a big trim today: scripts/word-budget-baseline.json
// freezes each file at its size on the day it was written; a file may shrink, never grow past its
// baseline, and a file with no baseline (a new rule) may not start over its limit. Lower the baseline
// with `node scripts/audit-anchors.mjs --write-word-baseline` after trimming.
export const WORD_BASELINE_FILE = 'scripts/word-budget-baseline.json';
export const CLAUDE_MD_WORDS = 1800;
export const wordLimitFor = (file) => (file === 'CLAUDE.md' ? CLAUDE_MD_WORDS : BUDGETS.ruleBodyWords);

/** Words per guidance file: CLAUDE.md and every .claude/rules/*.md (body words, frontmatter excluded). */
export function measureGuidanceWords(root) {
  const out = {};
  const claude = path.join(root, 'CLAUDE.md');
  if (fs.existsSync(claude)) out['CLAUDE.md'] = countBodyWords(fs.readFileSync(claude, 'utf8'));
  const rulesDir = path.join(root, '.claude', 'rules');
  if (fs.existsSync(rulesDir)) {
    for (const f of fs.readdirSync(rulesDir).filter(f => f.endsWith('.md')).sort()) {
      out[`.claude/rules/${f}`] = countBodyWords(fs.readFileSync(path.join(rulesDir, f), 'utf8'));
    }
  }
  return out;
}

/** current/baseline: { file: words }. Returns { failures: [{file, words, cap, why}], shrunk: [{file, words, baseline}] }. */
export function wordBudgetRatchet(current, baseline, limitFor = wordLimitFor) {
  const failures = [];
  const shrunk = [];
  for (const [file, words] of Object.entries(current)) {
    if (Object.hasOwn(baseline, file)) {
      if (words > baseline[file]) failures.push({ file, words, cap: baseline[file], why: 'grew past its frozen size' });
      else if (words < baseline[file]) shrunk.push({ file, words, baseline: baseline[file] });
    } else if (words > limitFor(file)) {
      failures.push({ file, words, cap: limitFor(file), why: 'new file over its word limit (no baseline)' });
    }
  }
  return { failures, shrunk };
}

// ---------- stale active plans (hygiene audit 2026-12-09) ----------

export function compareVersions(a, b) {
  const pa = String(a).split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/**
 * A plan still marked `status: active` whose target release is older than the app's current version.
 * `target_release: X.Y.Z` in the frontmatter is the explicit form (reported as a failure); otherwise the
 * release a plan names in prose ("Release N = v1.3.0", "targets 1.4", "ships in v1.3.1") is a guess
 * (reported as a warning). The NEWEST version a plan names counts, so a two-release plan is stale only
 * once its last release has shipped.
 */
export function staleActivePlan(text, currentVersion) {
  const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm || !/^status:\s*active\s*$/m.test(fm[1])) return null;
  const explicit = fm[1].match(/^target_release:\s*"?v?(\d+\.\d+(?:\.\d+)?)"?\s*$/m)?.[1];
  if (explicit) {
    return compareVersions(explicit, currentVersion) < 0 ? { target: explicit, explicit: true } : null;
  }
  const body = text.slice(fm[0].length);
  const found = [];
  for (const re of [/Release N(?:\+\d)?\s*=\s*\**v?(\d+\.\d+\.\d+)/g, /\btarget(?:s|ing|ed)?\s+(?:release\s+)?v?(\d+\.\d+(?:\.\d+)?)/gi, /\bships?\s+in\s+v?(\d+\.\d+\.\d+)/gi]) {
    for (const m of body.matchAll(re)) found.push(m[1]);
  }
  if (!found.length) return null;
  const newest = found.sort(compareVersions).at(-1);
  return compareVersions(newest, currentVersion) < 0 ? { target: newest, explicit: false } : null;
}

export function stalePlans(root) {
  const pkg = path.join(subRepoRoot(root), 'youcoded', 'desktop', 'package.json');
  const plansDir = path.join(root, 'docs', 'active', 'plans');
  if (!fs.existsSync(pkg) || !fs.existsSync(plansDir)) return { version: null, plans: [] };
  const version = JSON.parse(fs.readFileSync(pkg, 'utf8')).version;
  const plans = [];
  for (const f of fs.readdirSync(plansDir).filter(f => f.endsWith('.md')).sort()) {
    const r = staleActivePlan(fs.readFileSync(path.join(plansDir, f), 'utf8'), version);
    if (r) plans.push({ file: `docs/active/plans/${f}`, ...r });
  }
  return { version, plans };
}

// ---------- checks (filesystem / git I/O) ----------

// One anchor → {ok, reason}. `test:` anchors are existence-checked here; the
// /audit FULL mode additionally RUNS them via each repo's test runner (the
// script stays fast and dependency-free — seconds, not minutes).
export function checkAnchor(root, anchor) {
  if (anchor.malformed !== undefined) {
    return { ok: false, reason: `unparseable doc-anchor JSON: ${anchor.malformed}` };
  }
  const rel = anchor.path ?? anchor.test;
  if (!rel) return { ok: false, reason: `anchor has neither path nor test: ${JSON.stringify(anchor)}` };
  // WHY skip an absent repo (2026-10-22, #29): MAP paths already do (see check 3). A doc anchor
  // into youcoded-admin — the private repo workspace CI never clones — failed CI as "missing"
  // although the file exists upstream. Unverifiable is not drift; it is reported as skipped.
  const repo = rel.split('/')[0];
  if (REPOS.includes(repo) && !fs.existsSync(path.join(subRepoRoot(root), repo, '.git'))) {
    return { ok: true, skipped: `${rel} (repo ${repo} not on disk)` };
  }
  const abs = path.join(baseFor(root, rel), rel);
  if (!fs.existsSync(abs)) return { ok: false, reason: `missing: ${rel}` };
  if (anchor.contains !== undefined) {
    let re;
    try { re = new RegExp(anchor.contains); }
    catch (e) { return { ok: false, reason: `invalid contains regex /${anchor.contains}/: ${e.message}` }; }
    if (!re.test(fs.readFileSync(abs, 'utf8'))) {
      return { ok: false, reason: `/${anchor.contains}/ not found in ${rel}` };
    }
  }
  return { ok: true };
}

// git-tracked files across workspace + sub-repos, sub-repo paths prefixed with
// their dir. git ls-files (not a tree walk) so node_modules/build output never
// appear and the whole sweep stays sub-second.
export function listTrackedFiles(root) {
  const files = [];
  const ls = (dir, prefix) => {
    try {
      // stderr ignored: a missing repo prints "fatal: not a git repository" otherwise
      const out = execFileSync('git', ['-C', dir, 'ls-files'],
        { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
      for (const f of out.split('\n')) if (f) files.push(prefix + f);
    } catch { /* repo missing (setup.sh not run) — its globs will visibly match nothing */ }
  };
  ls(root, '');
  const base = subRepoRoot(root);
  for (const r of REPOS) {
    if (fs.existsSync(path.join(base, r, '.git'))) ls(path.join(base, r), r + '/');
  }
  return files;
}

export function currentShas(root) {
  const shas = {};
  const get = (name, dir) => {
    try {
      shas[name] = execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    }
    catch { /* leave absent */ }
  };
  get('workspace', root);
  const base = subRepoRoot(root);
  for (const r of REPOS) if (fs.existsSync(path.join(base, r, '.git'))) get(r, path.join(base, r));
  return shas;
}

export function* walkMarkdown(dir, skipDirs = []) {
  if (!fs.existsSync(dir)) return;
  // sorted so anchor ordering (and thus report output) is deterministic across filesystems
  const entries = fs.readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || skipDirs.some(s => path.resolve(full) === path.resolve(s))) continue;
      yield* walkMarkdown(full, skipDirs);
    } else if (entry.name.endsWith('.md')) {
      yield full;
    }
  }
}

// ---------- diff scope ----------

// Reads the verified_shas: map from a report's frontmatter. Returns null when the
// report has none (e.g. the 2026-07-15 knowledge-mgmt changelog) so callers skip it.
export function parseReportShas(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const shas = {};
  let inShas = false;
  for (const line of m[1].split(/\r?\n/)) {
    if (/^verified_shas:\s*$/.test(line)) { inShas = true; continue; }
    if (inShas) {
      const kv = line.match(/^\s+([A-Za-z0-9_-]+):\s*([0-9a-f]{7,40})\s*$/);
      if (kv) { shas[kv[1]] = kv[2]; continue; }
      if (/^\S/.test(line)) inShas = false;
    }
  }
  return Object.keys(shas).length ? shas : null;
}

// Newest dated docs/audits report that carries verified_shas — the diff base.
export function latestShaReport(root) {
  const dir = path.join(root, 'docs', 'audits');
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir)
    .filter(f => /^\d{4}-\d{2}-\d{2}.*\.md$/.test(f))
    .sort()
    .reverse();
  for (const f of files) {
    const shas = parseReportShas(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (shas) return { file: path.join(dir, f), shas };
  }
  return null;
}

// Per-repo `git diff --name-only <sha>..HEAD`, sub-repo paths prefixed. An unknown
// SHA (history rewritten, shallow clone) becomes a note telling the agent to run
// /audit full — never a silent empty diff.
export function changedFilesSince(root, shas) {
  const changed = [];
  const notes = [];
  const dirs = { workspace: root };
  for (const r of REPOS) dirs[r] = path.join(subRepoRoot(root), r);
  for (const [name, sha] of Object.entries(shas)) {
    const dir = dirs[name];
    if (!dir || !fs.existsSync(path.join(dir, '.git'))) { notes.push(`repo ${name} not found on disk`); continue; }
    const prefix = name === 'workspace' ? '' : name + '/';
    try {
      const out = execFileSync('git', ['-C', dir, 'diff', '--name-only', `${sha}..HEAD`],
        // stderr ignored: an unknown base SHA prints "fatal: bad revision" otherwise
        { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
      for (const f of out.split('\n')) if (f) changed.push(prefix + f);
    } catch {
      notes.push(`repo ${name}: base SHA ${sha} unknown — run /audit full`);
    }
  }
  return { changed, notes };
}

// changed files × rule globs → which subsystems need semantic re-verification,
// plus the files matching NO rule (the "new subsystem without a rule" signal).
// Paths that legitimately match no rule. Counted and reported, never silently
// dropped — the whole point of the "files matching NO rule" signal is that a
// shipped subsystem with no rule shows up in it, and 607 rows of archived
// prototypes is how that signal got ignored.
//
// NOT listed here on purpose: .claude/hooks/**. Those are real, tested code
// (context-inject.test.mjs, glob-guard.test.mjs, both run by CI) and belong in
// the signal.
export const NO_RULE_EXPECTED = [
  /^docs\/archive\//,
  /^docs\/active\/prototypes\//,
  /^scripts\/ast-grep\/fixtures\//,
  /^flappy-bird\//,
];

export function affectedSubsystems(rules, changedFiles) {
  const affected = new Set();
  const covered = new Set();
  for (const f of changedFiles) {
    for (const rule of rules) {
      if (rule.globs.some(g => g.test(f))) { affected.add(rule.name); covered.add(f); }
    }
  }
  const uncoveredAll = changedFiles.filter(f => !covered.has(f));
  const uncovered = uncoveredAll.filter(f => !NO_RULE_EXPECTED.some(re => re.test(f)));
  return {
    affected: [...affected].sort(),
    uncovered,
    uncoveredExpected: uncoveredAll.length - uncovered.length,
  };
}

// A rule glob is "worktree-blind" when it names a sub-repo by its workspace path
// (`youcoded/desktop/...`) and therefore cannot match the same file inside a
// worktree (`worktrees/<name>/desktop/...`).
//
// WHY this exists: CLAUDE.md sends all non-trivial work into worktrees/<name>/,
// and Claude Code matches rule globs relative to the PROJECT ROOT. So on
// 2026-08-31, 115 of 138 glob entries were silently dead for exactly the work the
// workspace mandates. `.claude/rules/code-search.md` had already found the fix (a
// leading `**/`) on 2026-08-05 and nobody generalised it.
//
// MEASURED, not assumed: two scratch rules differing only in glob shape, aimed at
// one file at a worktree-shaped path, in one session — `**/desktop/tests/**`
// loaded and `youcoded/desktop/tests/**` did not. A glob also fires fine on a path
// under the gitignored worktrees/ dir, so the relaxation reaches real worktrees.
//
// SCOPE, so a later reader does not over-trust this: it checks the SHAPE of a glob
// against tracked files using this file's deliberately-simple globToRegex. It
// cannot tell you what Claude Code's matcher actually loaded — that is
// .claude/hooks/instructions-log.sh.
//
// Exemptions are NAMED AND COUNTED, never silent, and there are four kinds. The
// last — an explicit `# repo-pinned` comment — is an ESCAPE HATCH THAT NO RULE
// CURRENTLY USES: `blind` FAILS THE RUN, so a glob that must keep its repo prefix
// needs a way to say so or the audit stays red forever. It is here for the first
// rule that needs it, not for any that exist. (Two drafts of the plan pinned four
// globs believing they needed it; measured, relaxing all four reached one extra
// file in the whole workspace.)
//
// `fix` is the exact replacement string, so the migration has no second table of
// prefixes to drift out of sync with this function.
export function worktreeBlindGlobs(rules, trackedFiles) {
  const blind = [], exempt = [], overmatch = [];
  for (const rule of rules) {
    for (const glob of rule.fm.paths) {
      if (glob === '**') {
        exempt.push({ rule: rule.name, glob, reason: 'the deliberate eager glob' });
        continue;
      }
      const [head, ...rest] = glob.split('/');
      if (head === '**') {
        // Already worktree-safe. Report anything it reaches outside its own repo
        // so a relaxation's blast radius is a visible number, not a surprise.
        const re = globToRegex(glob);
        const hits = trackedFiles.filter(f => re.test(f));
        const repos = new Set(hits.map(f => f.split('/')[0]));
        if (repos.size > 1) {
          const count = r => hits.filter(f => f.startsWith(r + '/')).length;
          const main = [...repos].sort((a, b) => count(b) - count(a))[0];
          overmatch.push({ rule: rule.name, glob, files: hits.filter(f => !f.startsWith(main + '/')) });
        }
        continue;
      }
      if (!REPOS.includes(head)) {
        exempt.push({ rule: rule.name, glob, reason: 'workspace-root path — worktrees are of the sub-repos' });
        continue;
      }
      if (rest.length === 1 && rest[0] === '**') {
        exempt.push({ rule: rule.name, glob, reason: 'whole-repo glob — relaxing it would make the rule eager' });
        continue;
      }
      // An explicit opt-out, read from the rule's own source line.
      const pinned = new RegExp(`^\\s*-\\s*"${glob.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"\\s*#.*repo-pinned`, 'm');
      if (rule.text && pinned.test(rule.text)) {
        exempt.push({ rule: rule.name, glob, reason: 'repo-pinned by an explicit comment in the rule' });
        continue;
      }
      blind.push({ rule: rule.name, glob, fix: ['**', ...rest].join('/') });
    }
  }
  return { blind, exempt, overmatch };
}

// A .claude/rules/ directory inside a sub-repo is never loaded by a session rooted
// at the workspace, so it cannot be reached, cannot be audited from here, and
// silently forks whatever it duplicates.
//
// WHY: youcoded/.claude/rules/android-runtime.md sat at last_verified 2026-04-29
// with no verify: block for four months, diverging in both directions from the
// workspace copy of the same rule. Nothing could have noticed. Confirmed by
// measurement 2026-08-31: Claude Code discovers .claude/rules/ at the PROJECT root,
// so that copy only ever fired for a session rooted inside youcoded/.
export function strayRuleDirs(root) {
  const out = [];
  for (const repo of REPOS) {
    const dir = path.join(subRepoRoot(root), repo, '.claude', 'rules');
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter(f => f.endsWith('.md')).sort();
    if (files.length) out.push({ repo, files });
  }
  return out;
}

// A doc under docs/active/ whose IDENTICAL sub-path also exists under docs/archive/.
// That is one document in two places, and the live copy is the stale one — archiving
// copies it across and the original is meant to go. On 2026-09-03 three of them sat in
// this checkout (the 2026-09-01 roadmap-restructure spec, plan and handoff), the active
// copies still saying `status: active` for work that had shipped; a session searching
// live docs reads the wrong one, which is exactly the drift this file exists to catch.
//
// Sub-path, not basename: `design/<a>/copy.md` and `design/<b>/copy.md` are two real
// documents, and comparing basenames alone would report them as a duplicate.
//
// A FAILURE since 2026-09-03: the three leftovers were deleted the same day, so a
// shadowed live doc can only be a new mistake now — the same escalation the stray-rules
// check went through on 2026-09-02.
export function shadowedActiveDocs(root) {
  const rel = (base, f) => path.relative(base, f).replaceAll('\\', '/');
  const active = path.join(root, 'docs', 'active');
  const archive = path.join(root, 'docs', 'archive');
  if (!fs.existsSync(active) || !fs.existsSync(archive)) return [];
  const archived = new Set([...walkMarkdown(archive, [])].map(f => rel(archive, f)));
  return [...walkMarkdown(active, [])]
    .map(f => rel(active, f))
    .filter(r => archived.has(r))
    .sort();
}

// A `?switch=` the workbench mock reads that the shot rig's README never names.
//
// WHY THIS IS A CHECK AND NOT A SENTENCE (2026-09-09). A shot plan that omits a switch
// does not fail — it captures the surface in whatever state the fixture defaults to, and
// an EMPTY card is indistinguishable from a card whose feature was never built. On
// 2026-09-09 a review deck showed the Claude Code card with no usage bars because its plan
// omitted `?planUsage=1`; Destin read the picture correctly and asked for a feature that
// had shipped four days earlier. Eleven of the eighteen switches were undocumented that
// morning, `?planUsage` and `?chatgpt` among them — the two that shape the very surface
// being reviewed.
//
// The README section is the list a session writing a plan actually reads, so that is what
// this compares against; a switch documented anywhere in that file counts.
//
// A WARNING, not a failure: a switch added mid-build is legitimately undocumented for an
// hour, and a permanently red audit is one everybody learns to ignore (ledger, 2026-09-09).
export function undocumentedWorkbenchSwitches(root) {
  const workbench = path.join(subRepoRoot(root), 'youcoded', 'desktop', 'src', 'renderer',
    'dev', 'workbench');
  const shim = path.join(workbench, 'mock-shim.ts');
  const readme = path.join(root, 'scripts', 'ui-review', 'README.md');
  // Either side absent (a checkout without the app, or without the rig) is not drift.
  if (!fs.existsSync(shim) || !fs.existsSync(readme)) return [];
  // WHY every workbench source file, not only mock-shim.ts (2026-10-21): switches are also
  // read in seed-chat.ts and the fixtures (?providerError=, ?anthropicError=), and a check
  // that read one file said nothing about them. Tests excluded — they read no URL.
  const sources = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) sources.push(p);
    }
  };
  walk(workbench);
  const src = sources.map((p) => fs.readFileSync(p, 'utf8')).join('\n');
  const docs = fs.readFileSync(readme, 'utf8');
  const found = new Set();
  // Both spellings in the file: `new URLSearchParams(location.search).get('x')` and a
  // hoisted `searchParams.get('x')`.
  // `(?<!\.)searchParams`: a bare hoisted `searchParams`, never `url.searchParams` — a fake
  // server's own request parameters (fixtures/fake-home-assistant.ts) are not page switches.
  for (const m of src.matchAll(/(?:location\.search\)|(?<!\.)searchParams)\s*\)?\.get\(\s*'([A-Za-z0-9_]+)'/g)) {
    found.add(m[1]);
  }
  return [...found].filter(s => !docs.includes('?' + s)).sort();
}

// ---------- main ----------

const CODE_EXT = /\.(ts|tsx|js|mjs|cjs|kt|kts|java|sh|ps1|sql|toml|gradle)$/;

function main() {
  const args = process.argv.slice(2);
  const asJson = args.includes('--json');
  const noDiff = args.includes('--no-diff');
  const rootIdx = args.indexOf('--root');
  // Guard the CLI surface: a bad --root or a non-workspace dir must produce one specific
  // error line, not a raw ENOENT stack (workspace error-message standard).
  if (rootIdx !== -1 && (args[rootIdx + 1] === undefined || args[rootIdx + 1].startsWith('--'))) {
    console.error('audit-anchors: --root requires a directory argument (e.g. --root /c/Users/desti/youcoded-dev)');
    process.exit(1);
  }
  const root = rootIdx !== -1
    ? path.resolve(args[rootIdx + 1])
    : path.resolve(fileURLToPath(new URL('..', import.meta.url)));
  for (const [what, p] of [
    ['workspace root', root],
    ['rules dir', path.join(root, '.claude', 'rules')],
    ['CLAUDE.md', path.join(root, 'CLAUDE.md')],
  ]) {
    if (!fs.existsSync(p)) {
      console.error(`audit-anchors: ${what} not found at ${p} — is --root pointing at the youcoded-dev workspace?`);
      process.exit(1);
    }
  }

  // Say so when sub-repos come from the main checkout: a worktree audit then checks
  // THIS branch's docs against code that may be older than the branch expects.
  if (subRepoRoot(root) !== root && !asJson) {
    console.log(`note: sub-repos resolved from the main checkout ${subRepoRoot(root)} (this is a worktree)`);
    // …and a behind SUB-REPO invents MAP-path failures the same way a behind
    // workspace invents doc failures: on 2026-09-05 a test merged to youcoded
    // master was reported missing for an hour because the shared checkout was 8
    // commits back. The workspace warning below could not see it — the two are
    // different repos and go stale independently.
    for (const repo of REPOS) {
      const behind = behindCount(path.join(subRepoRoot(root), repo));
      if (behind > 0) {
        console.log(`note: ${repo}/ in that checkout is ${behind} commit(s) behind origin/master — a MAP path reported missing may simply not be pulled yet.`);
      }
    }
  }
  // A behind checkout invents failures. On 2026-09-05 a session running this in the
  // shared checkout got two: a doc reported as living in BOTH docs/active and
  // docs/archive (it had been archived upstream) and a word-budget violation (fixed
  // upstream) — and spent calls on each before noticing. CLAUDE.md warns that a stale
  // checkout governs the session; this says it at the moment it would mislead.
  if (!asJson) {
    const behind = behindCount(root);
    if (behind > 0) {
      console.log(`note: this checkout is ${behind} commit(s) behind origin/master — failures below may already be FIXED upstream. Re-check from a worktree at origin/master before acting on one.`);
    }
  }
  const result = {
    ok: true,
    anchors: { total: 0, failed: [] },
    mapPaths: { total: 0, missing: [] },
    ruleGlobs: { failed: [] },
    // WHY ruleBodyWarnings is separate from violations (2026-09-23): an over-budget rule
    // body is a trim-when-convenient signal, not a build-blocking one — result.ok below
    // never reads this array. Rule-body warnings only (pty-io.md et al were measured
    // over budget by whole-file `wc -w`, which counts the frontmatter too; the real,
    // frontmatter-stripped body count is what this budget means, and conflating the two
    // is how "nothing flagged" got reported for files that were actually compliant).
    budgets: { violations: [], ruleBodyWarnings: [], eagerTokens: 0, eagerLimit: BUDGETS.eagerTokens },
    diffScope: null,
    currentShas: {},
  };

  // 1. rules: verify: anchors + per-rule body budget
  const rulesDir = path.join(root, '.claude', 'rules');
  const rules = [];
  // WHY (2026-09-23): a rule with NO frontmatter block has no `paths:` scope, so Claude
  // Code loads it EAGERLY on every session — exactly like README.md before it got real
  // frontmatter. Such a rule never enters `rules[]` below (it's skipped as a parse
  // failure), so the eager-token total silently missed it. Tracked here and folded into
  // eagerWords at budget time so a frontmatter-less rule counts the same as any other
  // eager one, instead of vanishing from the estimate it should inflate.
  let noFrontmatterWords = 0;
  for (const f of fs.readdirSync(rulesDir).filter(f => f.endsWith('.md') && f !== 'README.md').sort()) {
    const text = fs.readFileSync(path.join(rulesDir, f), 'utf8');
    const fm = parseRuleFrontmatter(text);
    // Parse failures count toward total too, so the summary math stays non-negative
    // (failed ⊆ total) and the failure is visible in the printed ratio.
    if (!fm) {
      result.anchors.total++;
      result.anchors.failed.push({ source: `.claude/rules/${f}`, reason: 'no frontmatter block' });
      noFrontmatterWords += countBodyWords(text);
      continue;
    }
    if (fm.errors.length) {
      // Off-schema frontmatter: don't trust the partial parse (no paths would misclassify
      // the rule as eager; no verify would silently skip its anchors). Fail each error loudly.
      for (const e of fm.errors) {
        result.anchors.total++;
        result.anchors.failed.push({ source: `.claude/rules/${f}`, reason: e });
      }
      continue;
    }
    rules.push({ name: f.replace(/\.md$/, ''), file: `.claude/rules/${f}`, fm, text });
    for (const anchor of fm.verify) {
      result.anchors.total++;
      const r = checkAnchor(root, anchor);
      if (!r.ok) result.anchors.failed.push({ source: `.claude/rules/${f}`, anchor, reason: r.reason });
      if (r.skipped) (result.anchors.skipped ??= []).push(r.skipped);
    }
    const words = countBodyWords(text);
    if (words > BUDGETS.ruleBodyWords) {
      result.budgets.ruleBodyWarnings.push({ file: `.claude/rules/${f}`, words, limit: BUDGETS.ruleBodyWords });
    }
  }

  // 2. doc anchors (docs/archive excluded — dead docs carry no live claims)
  const skipDirs = [path.join(root, 'docs', 'archive')];
  for (const dir of DOC_DIRS) {
    for (const file of walkMarkdown(path.join(root, dir), skipDirs)) {
      const relFile = path.relative(root, file).replaceAll('\\', '/');
      for (const anchor of harvestDocAnchors(fs.readFileSync(file, 'utf8'))) {
        result.anchors.total++;
        const r = checkAnchor(root, anchor);
        if (!r.ok) result.anchors.failed.push({ source: relFile, anchor, reason: r.reason });
        if (r.skipped) (result.anchors.skipped ??= []).push(r.skipped);
      }
    }
  }

  // 3. MAP: every path cell must exist
  const mapFile = path.join(root, 'docs', 'MAP.md');
  if (fs.existsSync(mapFile)) {
    const mapPaths = harvestMapPaths(fs.readFileSync(mapFile, 'utf8'));
    result.mapPaths.total = mapPaths.length;
    for (const p of mapPaths) {
      // WHY skip a repo that is not on disk (2026-09-16): the claim checker already
      // does (`repo X not on disk`), but MAP paths did not, so the first MAP row
      // naming a file in youcoded-admin — the one PRIVATE repo, which workspace CI
      // never clones — turned every CI run red with five "missing" files that exist
      // upstream. A path in an absent repo is unverifiable, not drift; it is listed
      // under `skipped` so the gap stays visible without failing the run.
      const repo = p.split('/')[0];
      if (REPOS.includes(repo) && !fs.existsSync(path.join(subRepoRoot(root), repo, '.git'))) {
        (result.mapPaths.skipped ??= []).push(`${p} (repo ${repo} not on disk)`);
        continue;
      }
      if (!fs.existsSync(path.join(baseFor(root, p), p))) result.mapPaths.missing.push(p);
    }
  } else {
    result.mapPaths.missing.push('docs/MAP.md (the map itself is missing)');
  }

  // 3b. scripts named in skills, slash commands and CLAUDE.md must exist
  result.scriptPaths = { total: 0, missing: [] };
  {
    const sources = [path.join(root, 'CLAUDE.md')];
    const walk = (dir) => { if (!fs.existsSync(dir)) return; for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const f = path.join(dir, e.name); if (e.isDirectory()) walk(f); else if (f.endsWith('.md')) sources.push(f); } };
    walk(path.join(root, '.claude', 'skills')); walk(path.join(root, '.claude', 'commands'));
    for (const file of sources) {
      if (!fs.existsSync(file)) continue;
      for (const p of harvestScriptPaths(fs.readFileSync(file, 'utf8'))) {
        result.scriptPaths.total++;
        if (!fs.existsSync(path.join(root, p))) result.scriptPaths.missing.push(`${path.relative(root, file)}: ${p}`);
      }
    }
  }

  // 4. every rule glob must still match >=1 tracked file (catches renamed dirs)
  const tracked = listTrackedFiles(root);
  for (const rule of rules) {
    for (const glob of rule.fm.paths) {
      if (glob === '**') continue; // the deliberate eager rule
      const re = globToRegex(glob);
      if (!tracked.some(f => re.test(f))) result.ruleGlobs.failed.push({ rule: rule.file, glob });
    }
  }

  // 4b. every rule glob must ALSO match its file inside a worktree — see
  // worktreeBlindGlobs above for why that is not optional in this workspace.
  result.worktreeGlobs = worktreeBlindGlobs(rules, tracked);

  // 4d. no sub-repo may carry its own .claude/rules/ — see strayRuleDirs.
  result.strayRules = strayRuleDirs(root);

  // 4e. a live doc shadowed by an archived copy of itself — see shadowedActiveDocs.
  result.shadowedDocs = shadowedActiveDocs(root);

  // 4f. work that exists on this disk only — see strandedWorktrees. A WARNING:
  // it never fails the run, because an active session is legitimately dirty.
  result.strandedWork = strandedWorktrees(root);

  // 4g. a workbench switch the shot rig's README never names — see
  // undocumentedWorkbenchSwitches. A WARNING: a switch added mid-build is
  // legitimately undocumented for an hour.
  result.undocumentedSwitches = undocumentedWorkbenchSwitches(root);

  // 4c. frontmatter must survive a STRICT YAML parser — a rule whose frontmatter
  // throws loses its paths: and loads eagerly on every session (see the function).
  result.yamlUnsafe = yamlUnsafeFrontmatter(rules);

  // 5. budgets: slim PITFALLS + the eager-load set (CLAUDE.md + eager rules)
  const pitfallsFile = path.join(root, 'docs', 'PITFALLS.md');
  if (fs.existsSync(pitfallsFile)) {
    const words = countBodyWords(fs.readFileSync(pitfallsFile, 'utf8'));
    if (words > BUDGETS.pitfallsWords) {
      result.budgets.violations.push({ file: 'docs/PITFALLS.md', words, limit: BUDGETS.pitfallsWords });
    }
  }
  // WHY += noFrontmatterWords: a rule that failed to parse above (no frontmatter at all)
  // is missing from `rules[]`, but it is EAGER — Claude Code has no `paths:` to scope it
  // by, so it loads every session exactly like an unscoped rule below would.
  let eagerWords = countBodyWords(fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8')) + noFrontmatterWords;
  for (const rule of rules) {
    if (!rule.fm.paths.length || rule.fm.paths.includes('**')) eagerWords += countBodyWords(rule.text);
  }
  result.budgets.eagerTokens = Math.ceil(eagerWords * 1.33); // rough words→tokens
  if (result.budgets.eagerTokens > BUDGETS.eagerTokens) {
    result.budgets.violations.push({
      file: 'CLAUDE.md + eager rules', words: eagerWords,
      limit: BUDGETS.eagerTokens, note: 'estimated tokens over the eager-load budget',
    });
  }

  // 5b. word-budget ratchet: guidance files may shrink, never grow past scripts/word-budget-baseline.json
  const wordsNow = measureGuidanceWords(root);
  const baselineFile = path.join(root, WORD_BASELINE_FILE);
  if (args.includes('--write-word-baseline')) {
    fs.writeFileSync(baselineFile, JSON.stringify(wordsNow, null, 2) + '\n');
    console.log(`wrote ${WORD_BASELINE_FILE} (${Object.keys(wordsNow).length} files)`);
    process.exit(0);
  }
  const wordBaseline = fs.existsSync(baselineFile) ? JSON.parse(fs.readFileSync(baselineFile, 'utf8')) : null;
  result.wordRatchet = wordBaseline
    ? wordBudgetRatchet(wordsNow, wordBaseline)
    : { failures: [], shrunk: [], noBaseline: true }; // a workspace without the baseline file (a test fixture, an old checkout) is not ratcheted

  // 5c. active plans whose target release has already shipped
  result.stalePlans = stalePlans(root);

  // 6. diff scope vs the last report with verified_shas
  result.currentShas = currentShas(root);
  if (!noDiff) {
    const report = latestShaReport(root);
    if (report) {
      const { changed, notes } = changedFilesSince(root, report.shas);
      const compiled = rules.map(r => ({
        name: r.name,
        globs: r.fm.paths.filter(g => g !== '**').map(globToRegex),
      }));
      const { affected, uncovered, uncoveredExpected } = affectedSubsystems(compiled, changed);
      result.diffScope = {
        baseReport: path.relative(root, report.file).replaceAll('\\', '/'),
        changedCount: changed.length,
        affected,
        uncoveredCode: uncovered.filter(f => CODE_EXT.test(f)),
        uncoveredExpected,
        notes,
      };
    } else {
      result.diffScope = { baseReport: null, notes: ['no prior report with verified_shas — run /audit full'] };
    }
  }

  result.ok = !result.anchors.failed.length && !result.mapPaths.missing.length
    && !result.scriptPaths.missing.length
    && !result.ruleGlobs.failed.length && !result.budgets.violations.length
    && !result.yamlUnsafe.length && !result.worktreeGlobs.blind.length
    && !(result.strayRules || []).length && !(result.shadowedDocs || []).length
    && !result.wordRatchet.failures.length
    && !result.stalePlans.plans.some(p => p.explicit);

  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    printHuman(result, root);
  }
  process.exit(result.ok ? 0 : 1);
}

function printHuman(r, root = process.cwd()) {
  console.log(`anchors: ${r.anchors.total - r.anchors.failed.length}/${r.anchors.total} ok · `
    + `MAP paths: ${r.mapPaths.total - r.mapPaths.missing.length}/${r.mapPaths.total} ok · `
    + `eager ≈${r.budgets.eagerTokens} tokens (limit ${r.budgets.eagerLimit})`);
  const printed = [];
  const dump = (label, arr) => {
    if (!arr.length) return;
    console.log(`FAIL ${label}:`);
    for (const x of arr) {
      const line = typeof x === 'string' ? x : JSON.stringify(x);
      printed.push(line);
      console.log('  ' + line);
    }
  };
  const warn = (label, arr) => {
    if (!arr.length) return;
    console.log(`WARN ${label}:`);
    for (const x of arr) console.log('  ' + (typeof x === 'string' ? x : JSON.stringify(x)));
  };
  dump('anchors', r.anchors.failed);
  dump('MAP paths missing', r.mapPaths.missing);
  dump('scripts named in skills/commands/CLAUDE.md that do not exist', r.scriptPaths?.missing ?? []);
  warn('MAP paths in a repo that is not on disk (unverifiable here, not drift)', r.mapPaths.skipped || []);
  warn('anchors in a repo that is not on disk (unverifiable here, not drift)', r.anchors.skipped || []);
  dump('rule globs matching nothing', r.ruleGlobs.failed);
  // A FAILURE since 2026-09-02: the one stray fork (youcoded/.claude/rules/android-runtime.md)
  // was deleted in youcoded PR #378, so a sub-repo rules dir can only be a new mistake now.
  dump('rule files in a sub-repo — never loaded from the workspace, and a silent fork (delete it; the workspace rule owns it)',
       (r.strayRules || []).flatMap(x => x.files.map(f => `${x.repo}/.claude/rules/${f}`)));
  dump('worktree-blind rule globs (these never fire on work done in worktrees/)',
       (r.worktreeGlobs?.blind || []).map(x => `${x.rule}: ${x.glob}  ->  ${x.fix}`));
  warn('work on this disk only — quiet worktrees holding uncommitted or unpushed work (commit and push them; do NOT delete them)',
       (r.strandedWork || []).map(x => `${x.branch ?? '(detached)'}: ${x.dirtyFiles} uncommitted, ${x.unpushedCommits} unpushed, idle ${x.idleHours}h  ->  ${x.path}`));
  warn('workbench switches the shot rig\'s README never names (a plan that omits one captures an EMPTY card, which reads as a missing feature)',
       (r.undocumentedSwitches || []).map(s => `?${s}=  ->  document it in scripts/ui-review/README.md`));
  // A WARNING, not a failure: trim when convenient. A rule over its word budget still
  // loads correctly (it's path-scoped); the budget is about session-cost hygiene, not
  // correctness, so it must not turn the whole mechanical pass red.
  warn('rule bodies over the word budget (trim when convenient — not build-blocking)',
       (r.budgets.ruleBodyWarnings || []).map(x => `${x.file}: ${x.words} words (limit ${x.limit})`));
  if (r.worktreeGlobs) {
    console.log(`worktree-safe globs: ${r.worktreeGlobs.blind.length} blind · `
      + `${r.worktreeGlobs.exempt.length} exempt (named) · `
      + `${r.worktreeGlobs.overmatch.length} reaching outside their repo`);
  }
  dump('rule frontmatter a strict YAML parser rejects (these load EAGERLY, every session)',
       (r.yamlUnsafe || []).map(u => `${u.file}: ${u.reason}`));
  dump('live docs that also exist under docs/archive/ — same document twice; the docs/active/ copy is the stale one (delete it, or un-archive if it is genuinely back in flight)',
       (r.shadowedDocs || []).map(d => `docs/active/${d}`));
  dump('budget violations', r.budgets.violations);
  dump('guidance files over their frozen word count (a file may shrink, never grow — trim it, or move the text to a depth doc)',
       (r.wordRatchet?.failures || []).map(x => `${x.file}: ${x.words} words, cap ${x.cap} — ${x.why}`));
  if (r.wordRatchet?.shrunk?.length) {
    console.log(`note: ${r.wordRatchet.shrunk.length} guidance file(s) are now below their frozen size — lock the gain with --write-word-baseline`);
  }
  dump('active plans whose target_release has already shipped (archive the plan, or move its target)',
       (r.stalePlans?.plans || []).filter(p => p.explicit).map(p => `${p.file}: targets ${p.target}, app is ${r.stalePlans.version}`));
  warn('active plans that seem to name a release older than the current app version (archive them if done)',
       (r.stalePlans?.plans || []).filter(p => !p.explicit).map(p => `${p.file}: names ${p.target}, app is ${r.stalePlans.version}`));
  if (r.diffScope) {
    console.log(r.diffScope.baseReport
      ? `diff scope vs ${r.diffScope.baseReport}: ${r.diffScope.changedCount} changed files → `
        + `affected subsystems: ${r.diffScope.affected.join(', ') || '(none)'}`
      : 'diff scope: no base report with verified_shas — run /audit full');
    for (const n of r.diffScope.notes || []) console.log('  note: ' + n);
    if (r.diffScope.uncoveredCode?.length) {
      console.log(`  changed code files matching NO rule (${r.diffScope.uncoveredCode.length}`
        + `, plus ${r.diffScope.uncoveredExpected ?? 0} in archives/prototypes/fixtures — expected):`);
      for (const f of r.diffScope.uncoveredCode.slice(0, 20)) console.log('    ' + f);
    }
  }
  if (!r.ok) {
    const blamed = uncommittedPaths(root).filter(f => printed.some(line => line.includes(f)));
    if (blamed.length) {
      console.log('NOTE: these failures name files with UNCOMMITTED local changes — most likely');
      console.log('      another session\'s in-flight work, NOT drift for you to "fix":');
      for (const f of blamed) console.log('        ' + f);
      console.log('      CI only ever sees committed files. Run `git status` and leave them alone.');
    }
  }
  console.log(r.ok
    ? 'MECHANICAL PASS: OK'
    : 'MECHANICAL PASS: FAILURES — every failure above is confirmed drift; fix now'
      + ' (except any flagged UNCOMMITTED above).');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main();
}
