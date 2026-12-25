#!/usr/bin/env bash
# Executable-invariant check. Runs the ast-grep rules in rules/ two ways:
#
#   1. against the VIOLATION FIXTURES — every rule must fire (proves the rules work)
#   2. against the REAL SOURCE        — no rule may fire  (proves the code is clean)
#
# WHY both directions: a rule that silently stops matching is indistinguishable
# from a rule that passes. The workspace already lost a SessionStart hook that way
# (its worktree `find` matched nothing for weeks and printed no section, so nobody
# noticed). Fixtures make a broken rule fail loudly instead of going quiet.
#
# Usage: bash scripts/ast-grep/check.sh [<source-dir>]
#
#   <source-dir>  Defaults to the main checkout's youcoded/desktop/src. Pass one to
#                 scan a worktree instead — scripts/verify.sh does exactly that, so a
#                 branch is checked against ITS OWN source rather than master's.
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKSPACE="$(cd "$HERE/../.." && pwd)"
SOURCE_DIR="${1:-$WORKSPACE/youcoded/desktop/src}"

if [[ ! -d "$SOURCE_DIR" ]]; then
    echo "error: source dir not found: $SOURCE_DIR" >&2
    exit 2
fi

# The test tree beside src/ is scanned too (2026-09-16): rules scoped with a
# `**/tests/**` glob guard the tests themselves — the Windows-only breakages that
# kept master red for a week were all test-side shapes. Rules scoped to src/ do
# not match there, so the extra dir costs nothing for them.
TESTS_DIR="$(dirname "$SOURCE_DIR")/tests"
SCAN_DIRS=("$SOURCE_DIR")
[[ -d "$TESTS_DIR" ]] && SCAN_DIRS+=("$TESTS_DIR")

# Prefer a real install (pacman -S ast-grep / npm i -g @ast-grep/cli); npx works but
# re-resolves the binary on every invocation, which is slow enough to notice.
if command -v ast-grep >/dev/null 2>&1; then
    AG=(ast-grep)
else
    AG=(npx --yes --package @ast-grep/cli ast-grep)
    echo "note: using npx (slower). Install with: sudo pacman -S ast-grep"
fi

# How many findings the fixtures produce in all. Change it in the same commit as a rule or fixture;
# prove-rule.sh prints one rule's own count.
EXPECTED_VIOLATIONS=355

# WHY a retry: the scanner (often run through npx) now and then prints NOTHING on a
# busy machine. An empty answer used to be read as "no findings", which reported every
# rule as broken (or the source as clean) when the scanner had simply not run. A real
# answer is always a JSON list, so anything else is retried, then reported as a
# scanner failure rather than as a verdict about the code.
scan_json() {
    local out try
    for try in 1 2 3; do
        out="$("${AG[@]}" scan -c "$HERE/sgconfig.yml" --json "$@" 2>/dev/null)"
        if [[ "${out:0:1}" == "[" ]]; then printf '%s' "$out"; return 0; fi
        sleep 2
    done
    echo "  SCANNER FAILED — ast-grep gave no answer three times running; this is the tool, not the code." >&2
    return 1
}

count_findings() {
    # --json emits an array of matches; jq counts them. Fall back to grep if jq is absent.
    local out
    out="$(scan_json "$@")" || { echo "ERR"; return; }
    if command -v jq >/dev/null 2>&1; then
        printf '%s' "$out" | jq 'length' 2>/dev/null || echo "ERR"
    else
        printf '%s' "$out" | grep -c '"ruleId"' || echo 0
    fi
}

fail=0

# WHY a generator drift check (review round 2, 2026-09-16): a rule file built by
# a generator (scripts/ast-grep/generators/*.py — currently
# no-unstepped-infinite-animation, whose regexes are generated because ast-grep's
# Rust regex has no lookaround) can be hand-edited, or its generator edited
# without re-running it, and the two silently disagree from then on. Each
# generator supports `--check`: compares its own output to the committed YAML,
# prints and fails instead of writing. python3 is a soft dependency — skipped
# (not failed) when absent, same as the jq fallback above.
echo "== generated rules (drift check) =="
if command -v python3 >/dev/null 2>&1; then
    for gen in "$HERE"/generators/*.py; do
        [[ -e "$gen" ]] || continue
        if ! python3 "$gen" --check; then
            fail=1
        fi
    done
else
    echo "  SKIP — python3 not found; generated rules were not checked for drift"
fi

# WHY a dead-path check (review of u2, 2026-09-16): a rule scoped to one named
# file (`files: - "**/src/main/main.ts"`) matches NOTHING once that file is
# renamed or deleted — the real-source scan below then reports OK while the
# rule guards nothing. The retired text-reading tests threw on a missing file;
# this restores that for every rule at once. A "concrete" glob is one whose only
# wildcard is the leading `**/`; each must match at least one existing file under
# SCAN_DIRS. Fixture globs are skipped (the fixture pass covers those), and so is
# any glob with a wildcard past the leading `**/` (it names a family, not a file).
# Handles `files:` written as a block list (`  - "a"`) or a flow list (`["a", "b"]`).
# python3 is a soft dependency, as for the drift check above.
echo "== rule paths (every named file must exist) =="
if command -v python3 >/dev/null 2>&1; then
    if ! python3 - "$HERE/rules" "${SCAN_DIRS[@]}" <<'PY'
import os, re, sys
rules_dir, scan_dirs = sys.argv[1], sys.argv[2:]

def files_globs(text):
    # The `files:` value: either `files: [..]` on one line, or the `- item` lines under it.
    m = re.search(r'^files:[ \t]*\[(.*?)\]', text, re.M | re.S)
    if m:
        items = m.group(1).split(',')
    else:
        # WHY line by line (review of u2, 2026-09-16): the old one-regex block match
        # ended at the first line that was not `- item`, so a `# comment` line inside
        # the list silently dropped every path after it from this check. Walk the
        # lines under `files:` instead — list items are kept, comment and blank lines
        # skipped — and stop at the next top-level key (any other non-indented line).
        items = []
        m = re.search(r'^files:[ \t]*(?:#.*)?$', text, re.M)
        for line in (text[m.end():].split('\n')[1:] if m else []):
            if re.match(r'^[ \t]*(#.*)?$', line):
                continue
            item = re.match(r'^[ \t]*-[ \t]*(.*)$', line)
            if not item:
                break
            items.append(item.group(1))
    return [i.split(' #')[0].strip().strip('"\'') for i in items if i.strip()]

existing = []
for d in scan_dirs:
    for root, _, names in os.walk(d):
        existing += [os.path.join(root, n).replace(os.sep, '/') for n in names]

dead = 0
for name in sorted(os.listdir(rules_dir)):
    if not name.endswith('.yml'):
        continue
    text = open(os.path.join(rules_dir, name), encoding='utf-8').read()
    rule_id = re.search(r'^id:\s*(\S+)', text, re.M).group(1)
    for glob in files_globs(text):
        rest = glob[3:] if glob.startswith('**/') else glob
        if re.search(r'[*?\[{]', rest) or rest.startswith('fixtures/') or '/fixtures/' in rest:
            continue
        if not any(p.endswith('/' + rest) for p in existing):
            print(f'  FAIL — rule {rule_id}: files: glob "{glob}" matches no file (renamed or deleted?)')
            dead += 1
if dead:
    print('         The rule now guards nothing there. Point the glob at the file\'s new path,')
    print('         or drop the rule if the thing it guarded is gone on purpose.')
    sys.exit(1)
print('  OK — every concrete files: path in rules/ names an existing file')
PY
    then
        fail=1
    fi
else
    echo "  SKIP — python3 not found; rule paths were not checked"
fi

# WHY an exemption-table check (review of u8 and u9, 2026-09-16; NOT_CALLOUTS added in the
# review of u10): a few kept tests
# hold an exact per-file count for a short list of files (a count is not something a
# rule can express), and the matching rule skips those same files under `ignores:`.
# The two lists live in different repos. A file added to the rule's list but not the
# test's is silently unguarded — neither side notices. So each pairing below must
# agree: the rule's `# exemption-table: NAME` block of `ignores:` entries, compared by
# file name, equals the keys of `const NAME` in the test. A test key the rule never
# scans at all (not matched by its `files:`, e.g. App.tsx for the toggle rule) also
# counts as agreeing. One generic helper; add a pairing with one line.
#   pairing = rule file | test file (under tests/) | table name
# Format both sides must keep (the parser is line-based, not a YAML/TS parser):
#   - rule: the block starts at a `# exemption-table: NAME` comment inside
#     `ignores:` and ENDS at the next comment line (or the end of the list) —
#     put the block last, or close it with a comment, or the entries after it
#     are read as exemptions too;
#   - test: `const NAME … = {` ends its line (CRLF is fine), its keys are
#     single-quoted at one indentation, and the table closes with a line
#     starting `};`.
EXEMPTION_TABLES=(
    "no-hand-rolled-setting-row-toggle.yml|setting-row-authority.test.tsx|TOGGLES_OUTSIDE_A_ROW"
    "no-hardcoded-error-fallback.yml|status-strip-authority.test.tsx|HARDCODED_ERROR_FALLBACK"
)
echo "== exemption tables (a test's counted files = its rule's ignores:) =="
if ! command -v python3 >/dev/null 2>&1; then
    echo "  SKIP — python3 not found; exemption tables were not compared"
elif [[ ! -d "$TESTS_DIR" ]]; then
    echo "  SKIP — no tests/ beside $SOURCE_DIR; exemption tables were not compared"
else
    if ! python3 - "$HERE/rules" "$TESTS_DIR" "$SOURCE_DIR" "${EXEMPTION_TABLES[@]}" <<'PY'
import fnmatch, os, re, sys
rules_dir, tests_dir, source_dir, pairings = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]

def yaml_list(text, key):
    # (item, comment lines directly above it) for each `- item` under a top-level `key:`.
    out, comments = [], []
    m = re.search(r'^' + key + r':[ \t]*(?:#.*)?$', text, re.M)
    for line in (text[m.end():].split('\n')[1:] if m else []):
        if re.match(r'^[ \t]*$', line):
            continue
        c = re.match(r'^[ \t]*#(.*)$', line)
        if c:
            comments.append(c.group(1).strip())
            continue
        item = re.match(r'^[ \t]*-[ \t]*(.*)$', line)
        if not item:
            break
        out.append((item.group(1).split(' #')[0].strip().strip('"\''), comments))
        comments = []
    return out

def exemption_block(text, table):
    # Entries from the `# exemption-table: TABLE` comment up to the next comment.
    names, inside = [], False
    for glob, comments in yaml_list(text, 'ignores'):
        if comments:
            inside = any(re.match(r'exemption-table:\s*' + re.escape(table) + r'\b', c) for c in comments)
        if inside:
            names.append(glob.rsplit('/', 1)[-1])
    return names

def table_keys(src, table):
    # Top-level `'X.tsx':` keys of `const TABLE ... = {` up to its closing `};`.
    # WHY `[ \t]*\r?\n` (re-review of u8, 2026-09-16): open() already turns CRLF
    # into LF, but the table must not vanish for a file read some other way, or
    # for trailing spaces after the brace.
    m = re.search(r'const ' + re.escape(table) + r'\b[^=]*=\s*\{[ \t]*\r?\n', src)
    if not m:
        return None
    end = re.compile(r'^[ \t]*\};', re.M).search(src, m.end())
    body = src[m.end():end.start() if end else len(src)]
    first = re.search(r"^([ \t]*)'", body, re.M)
    if not first:
        return []
    return re.findall(r"^" + first.group(1) + r"'([^']+)'\s*:", body, re.M)

def scanned(path, text):
    # Does the rule scan this file at all? (`*` crosses `/`, as in ast-grep.)
    hit = lambda key: any(fnmatch.fnmatchcase(path, g) for g, _ in yaml_list(text, key))
    return hit('files') and not hit('ignores')

source_files = []
for root, _, names in os.walk(source_dir):
    source_files += [os.path.join(root, n).replace(os.sep, '/') for n in names]

bad = 0
for pairing in pairings:
    rule_file, test_file, table = pairing.split('|')
    text = open(os.path.join(rules_dir, rule_file), encoding='utf-8').read()
    src = open(os.path.join(tests_dir, test_file), encoding='utf-8').read()
    rule_names = exemption_block(text, table)
    test_names = table_keys(src, table)
    where = f'{rule_file} vs {test_file} {table}'
    if not rule_names:
        print(f'  FAIL — {where}: the rule has no "# exemption-table: {table}" block under ignores:')
        bad += 1
        continue
    if test_names is None:
        print(f'  FAIL — {where}: the test has no `const {table} = {{` table')
        bad += 1
        continue
    for name in sorted(set(rule_names) - set(test_names)):
        print(f'  FAIL — {where}: {name} is in the rule\'s ignores: but not the test\'s table — '
              'nothing counts it now. Remove it from the rule, or add it to the table.')
        bad += 1
    for name in sorted(set(test_names) - set(rule_names)):
        if any(p.endswith('/' + name) and scanned(p, text) for p in source_files):
            print(f'  FAIL — {where}: {name} is in the test\'s table but the rule still scans it — '
                  'add it to the rule\'s exemption-table block, or drop it from the table.')
            bad += 1
if bad:
    sys.exit(1)
print(f'  OK — {len(pairings)} exemption table(s) match their rules\' ignores:')
PY
    then
        fail=1
    fi
fi

# WHY a per-rule check and not just the total (2026-09-10): the count alone
# cannot tell "every rule fired" from "the right NUMBER of findings appeared".
# A rule added with no fixture — or one whose `files:` globs exclude the fixture
# directory, which is easy to miss because rules are path-scoped and fixtures are
# not — contributes zero findings, the total still matches, and the scan reports
# OK. That is a rule guarding nothing, passing the check written to prevent
# exactly that. Measured the day this was added: a new rule sailed through.
rule_ids() { rg --no-filename -o '^id: \S+' "$HERE"/rules/*.yml | sed 's/^id: //' | sort -u; }
firing_ids() {
    scan_json "$HERE/fixtures" \
        | { command -v jq >/dev/null 2>&1 && jq -r '.[].ruleId' || grep -o '"ruleId":"[^"]*"' | cut -d'"' -f4; } \
        | sort -u
}

echo "== fixtures (every rule must fire) =="
got="$(count_findings "$HERE/fixtures")"
if [[ "$got" == "$EXPECTED_VIOLATIONS" ]]; then
    echo "  OK — $got/$EXPECTED_VIOLATIONS rules fired on the violation fixtures"
    firing="$(firing_ids)"
    silent="$(comm -23 <(rule_ids) <(printf '%s\n' "$firing"))"
    if [[ -z "$firing" ]]; then
        # The count above succeeded and this second scan did not: the scanner failed.
        echo "  FAIL — could not list which rules fired (scanner gave no answer). Run the check again."
        fail=1
    elif [[ -n "$silent" ]]; then
        echo "  FAIL — these rules fired on NO fixture, so they guard nothing:"
        echo "$silent" | sed 's/^/         /'
        echo "         Add a violation fixture, and name its path in the rule's files: globs."
        fail=1
    fi
else
    echo "  FAIL — expected $EXPECTED_VIOLATIONS findings, got $got"
    echo "         A rule stopped matching. Run for detail:"
    echo "         ${AG[*]} scan -c $HERE/sgconfig.yml $HERE/fixtures"
    fail=1
fi

echo "== real source (no rule may fire) =="
got="$(count_findings "${SCAN_DIRS[@]}")"
if [[ "$got" == "0" ]]; then
    echo "  OK — no invariant violations in ${SCAN_DIRS[*]}"
else
    echo "  FAIL — $got invariant violation(s):"
    "${AG[@]}" scan -c "$HERE/sgconfig.yml" "${SCAN_DIRS[@]}" 2>/dev/null
    fail=1
fi

exit $fail
