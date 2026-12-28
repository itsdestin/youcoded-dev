# scripts/ui-review/deck/decisions.py
"""One page per feature holding what Destin decided, in his exact words: `decisions.md` beside its growing deck,
and `decisions-history.md` for what was replaced. This module is the only writer of either; a session files
entries (`review-cards.py decisions ...`) and never types his words. A folder with no decisions.md is untouched.

THE PAGE:

    # Mesh
    Goal: <one sentence>
    ## devices | Pair, name and remove devices | built
    - D12 | 2026-12-23 | mesh-sync#L-17/wifi | pic: switches.png
      Every switch sits below the lists of devices.
      > his exact words, one `>` per line
    - D13 | 2026-12-23 | mesh-sync#Q-3 | pic: none | clash: D4 | <why it is unclear which wins>
      How do devices join? He picked: All at once (picked)
    ## unsorted | Not filed yet | current

Under his words an entry may carry remarks that are not his, each with a label: `  Unsettled: <...>`.
An entry with no words of his ends its plain line with how he said it: (ticked), (accepted as listed), (picked), (answered), or (no exact words found).
Picked, ticked or approved, with or without words of his, it carries the deck's own text, whole: `  Approved change: <...>`, `  Approved option con: <...>`, `  Approved row wifi: <...>`;
`  Not approved change: <...>` under a No, or a row he did not pass; `  Proposed before his pick: <...>` when he took another option than the
recommended one, since the proposal may be what he turned down. Text of a row follows that row when a ticked list is split.
Where his words beside such text differ from it, his words win. Never copied: Today, Problem, how it was checked, the options he did not pick, how a check came out, and any text the entry already holds.
A list or screen he only moved past is not on the page at all: that approves nothing.
What he only accepted (a Yes, ticks, a pick, with nothing of his own anywhere on that step) files itself under the part its step or page names (`"part": "<id>"`), or the only part there is;
until it can, it waits in `unsorted` with the remark `  Only accepted: ...`. An entry that waits says which part it is `  For the part: ...`, when that is known, and whoever
is given the page is told of it.
Source: `<deck>#<step>[/<row>]` (several ticked rows: `/<row>+<row>`), `<deck>#<page>` or `<deck>#general` for a comment, or
`chat:<message id>`. The page has no size limit. The text a chat is given at its start has (cut at 10,000 characters; a helper's
prompt is not cut), so a part holds at most 6,000 and `everywhere`, the optional part delivered with every other, 4,000.
One answer that cannot be split may be any length in a part of its own. `deliver()` / `decisions show` is that text.

THE HISTORY: `# <title>`, any plain lines, then `## <heading>` (the part it was in) over entries whose first line ends ` | replaced-by: D30 | <why>`.
Ids are never reused.

`decisions-waiting.json` exists only while the page cannot be read: the answers he submitted meanwhile. The next command or build adds them.

WHICH PAGE A CHAT IS ON, for hooks: `<state>/<session id>.json`, where <state> is $YOUCODED_DECISIONS_STATE, else
${XDG_STATE_HOME:-~/.local/state}/youcoded/decision-pages. One file per chat, so two chats never overwrite each other:
    {"page": "/abs/decisions.md", "deck": "/abs/<feature>.json", "at": "2026-12-25T18:00:00Z",
     "looked": {"/abs/decisions.md": ["<chat message id>", ...]},
     "from": {"/abs/decisions.md": "<id of the first message about the feature>"}}
`page` is the last one this chat built, served or named with `decisions use`; it can be absent. No file: the chat is on no feature.
`.claude/hooks/decisions.mjs` reads it, and gives the chat and its helpers the page."""
import contextlib
import datetime
import glob
import json
import os
import re
import shlex
import sys
import tempfile
import time

from .designs import STATES as SCREEN_STATES, _approved_pictures, label_of
from .grows import answer_view, is_grows, real, settled_ids, step_info
from .spec import is_page, row_states, tickable

try:
    import fcntl
except ImportError:   # Windows
    fcntl = None

PAGE, HISTORY, WAITING = 'decisions.md', 'decisions-history.md', 'decisions-waiting.json'
PART_MAX, EVERYWHERE_MAX, HOOK_MAX = 6000, 4000, 10000   # characters
STATES = ('planned', 'current', 'built')
UNSORTED, EVERYWHERE = 'unsorted', 'everywhere'
HEAD, SEP, TICKED, ACCEPTED = ' → ', ' • ', ' (ticked)', ' (accepted as listed)'   # "<list> → <row> • <row> (ticked)"
ENTRY_RE = re.compile(r'^- (D\d+) \| (\d{4}-\d\d-\d\d) \| (\S+) \| pic: (\S.*?)(?: \| (replaced-by|clash): (D\d+) \| (\S.*))?$')
NOTE_RE = re.compile(r'^  [A-Z][\w .-]*: \S')   # a remark under his words, labelled so it cannot be taken for them
PROPOSED = 'Proposed before his pick: '
COPIED_RE = re.compile(PROPOSED + r'|(?:Approved|Not approved) (?:row ([\w.-]+)|proposal|change|notice|measure|risk|screen|state|option(?: \w+)?): ')   # the deck's text, not a session's remark
UNSURE = 'Unsettled: the deck was changed after he answered, so the text he approved could not be copied. Look it up before relying on this.'
ABOUT = ('About the page “', 'About anything else:')   # comments that belong to no question
CHOSE = ('yes', 'no', 'pick', 'picks', 'wrote')   # the answers that settle a step; any other only adds a comment to it
EASY = 'Only accepted: this files itself once its part is known, has room, and nothing filed on the same question stands beside it.'
FOR = 'For the part: '
WAITS = ('Only accepted: ', FOR)   # remarks an entry carries only while it is not filed
RESULTS = {'pass': 'Passed', 'fail': 'Failed', 'unclear': 'Unclear', 'todo': 'Not tried', 'run': 'Will run', 'skip': 'Skip'}
RECENT = 20   # messages listed when a page is started
SHOWN_MAX = 1500   # characters of one chat message printed in the list; filing always copies the whole


class DecisionsError(Exception):
    pass


# ── reading and writing the page ─────────────────────────────────────────────────────────────────

def _parse_entries(lines, name, history=False):
    """Entries and part headings, in order. `lines` is [(number, text)]."""
    items, e, seen = [], None, set()

    def bad(n, text, why):
        raise DecisionsError(f'{name} line {n}: {why} — "{text[:80]}"')

    def add(n, t, key, item):
        if key in seen:
            bad(n, t, f'{key} is used twice')
        seen.add(key)
        items.append(item)
        return item
    for n, t in lines:
        if e and not e['plain'] and not (t.startswith('  ') and t.strip()):
            bad(n, t, f'{e["id"]} needs its plain line here, after two spaces')
        m = ENTRY_RE.match(t)
        if m:
            e = add(n, t, m[1], {'id': m[1], 'date': m[2], 'source': m[3], 'pic': m[4], 'plain': '', 'words': None})
            if m[5] != 'replaced-by' if history else m[5] == 'replaced-by':
                bad(n, t, 'a history entry ends with " | replaced-by: Dn | why"' if history else 'a replaced entry belongs in ' + HISTORY)
            if m[5]:
                e[m[5]] = [m[6], m[7]]
        elif t.startswith('- '):
            bad(n, t, 'an entry reads "- D12 | 2026-12-23 | source | pic: none"')
        elif t.startswith('## '):
            e, p = None, [t[3:].strip()] if history else t[3:].split(' | ')
            if not p[0] or not history and not (len(p) == 3 and re.fullmatch(r'[\w.-]+', p[0]) and p[1].strip() and p[2] in STATES):
                bad(n, t, f'a part reads "## id | plain name | state", state one of {", ".join(STATES)}')
            add(n, t, '## ' + p[0], {'part': p[0], 'name': p[1] if p[1:] else '', 'state': p[2] if p[2:] else ''})
        elif not t.strip():
            continue
        elif e is None:
            bad(n, t, 'text that belongs to no entry')
        elif not e['plain']:
            e['plain'] = t[2:]
        elif NOTE_RE.match(t):
            e.setdefault('notes', []).append(t[2:])
        elif (t == '  >' or t.startswith('  > ')) and not e.get('notes'):
            e['words'] = (e['words'] + '\n' if e['words'] is not None else '') + t[4:]
        else:
            bad(n, t, 'expected his words after "  > ", or below them a remark such as "  Unsettled: ..."')
    if e and not e['plain']:
        bad(lines[-1][0], e['id'], 'the last entry has no plain line')
    return items


def _lasting(e):
    return [n for n in e.get('notes') or [] if not n.startswith(WAITS)]


def _entry_text(e):
    tag = ''.join(f' | {k}: {e[k][0]} | {e[k][1]}' for k in ('clash', 'replaced-by') if e.get(k))
    out = [f'- {e["id"]} | {e["date"]} | {e["source"]} | pic: {e["pic"]}{tag}', '  ' + e['plain']]
    return out + (['  > ' + w if w else '  >' for w in e['words'].split('\n')] if e['words'] is not None else []) + ['  ' + n for n in e.get('notes') or []]


def _parts(items):
    parts = []
    for i in items:
        if 'part' in i:
            parts.append({'id': i['part'], 'name': i['name'], 'state': i['state'], 'entries': []})
        else:
            parts[-1]['entries'].append(i)
    return parts


def parse_page(text, name=PAGE):
    """{'title', 'goal', 'parts': [{'id', 'name', 'state', 'entries': [...]}]}, or DecisionsError naming the line."""
    lines = text.split('\n')
    if not lines[0].startswith('# ') or not lines[0][2:].strip():
        raise DecisionsError(f'{name} line 1: the page starts with "# <feature>" — "{lines[0][:80]}"')
    if len(lines) < 2 or not lines[1].startswith('Goal: ') or not lines[1][6:].strip():
        raise DecisionsError(f'{name} line 2: expected "Goal: <one sentence>" — "{(lines + [""])[1][:80]}"')
    items = _parse_entries(list(enumerate(lines, 1))[2:], name)
    if items and 'part' not in items[0]:
        raise DecisionsError(f'{name}: {items[0]["id"]} comes before the first "## part" line')
    return {'title': lines[0][2:], 'goal': lines[1][6:], 'parts': _parts(items)}


def part_text(p):
    return '\n'.join([f'## {p["id"]} | {p["name"]} | {p["state"]}'] + [t for e in p['entries'] for t in _entry_text(e)])


def page_text(page):
    return '\n'.join([f'# {page["title"]}', f'Goal: {page["goal"]}'] + [part_text(p) for p in page['parts']]) + '\n'


def parse_history(text, name=HISTORY):
    """(the lines above the first heading, parts)."""
    lines = text.split('\n')
    if not lines[0].startswith('# '):
        raise DecisionsError(f'{name} line 1: the file starts with "# <feature>" — "{lines[0][:80]}"')
    at = next((i for i, t in enumerate(lines) if t.startswith(('## ', '- '))), len(lines))
    items = _parse_entries(list(enumerate(lines, 1))[at:], name, history=True)
    if items and 'part' not in items[0]:
        raise DecisionsError(f'{name} line {at + 1}: {items[0]["id"]} comes before the first "## <part id>" heading')
    return [t for t in lines[:at] if t.strip()], _parts(items)


def history_text(top, parts):
    return '\n'.join(top + [t for p in parts for t in [f'## {p["id"]}'] + [x for e in p['entries'] for x in _entry_text(e)]]) + '\n'


def deliver(path, part_ids=()):
    """What an agent is given: the goal, the list of parts, then `everywhere` and each named part word for word. Reads only."""
    page = parse_page(_read(path))
    have = {p['id']: p for p in page['parts']}
    missing = [i for i in part_ids if i not in have]
    if missing:
        raise DecisionsError(f'there is no part "{missing[0]}"; the parts are: {", ".join(have)}')
    return '\n'.join([_head(page, path)] + [part_text(have[i]) for i in dict.fromkeys([EVERYWHERE, *part_ids]) if i in have])


def _head(page, path):
    out = [f'# {page["title"]}', f'Goal: {page["goal"]}', 'Parts:'] + [f'{p["id"]} | {p["name"]} | {p["state"]} | {len(p["entries"])} entries' for p in page['parts']]
    waiting = sum(len(b.get('groups') or b['state'].get('answers') or [1]) for b in read_waiting(os.path.join(os.path.dirname(path), WAITING)))
    loose = {}
    for e in (e for p in page['parts'] if p['id'] == UNSORTED for e in p['entries']):
        loose.setdefault(next((f'for {n[len(FOR):]}' for n in e.get('notes') or [] if n.startswith(FOR)), 'part not known'), []).append(e['id'])
    if loose:
        script = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'review-cards.py')
        out.append('NOT FILED YET, and it may change what is written here: ' + '; '.join(f'{k}: {", ".join(loose[k])}' for k in sorted(loose))
                   + f'. Read it first: python3 {shlex.quote(script)} decisions show {shlex.quote(path)} {UNSORTED}')
    return '\n'.join(out + ([f'{waiting} of his newer answers are not on this page yet.'] if waiting else []))


def pieces(path):
    """What `deliver` joins, apart, for the hook that chooses by size."""
    page = parse_page(_read(path))
    return {'head': _head(page, path), 'unfiled': sum(len(p['entries']) for p in page['parts'] if p['id'] == UNSORTED),
            'parts': [{'id': p['id'], 'name': p['name'], 'state': p['state'], 'text': part_text(p)} for p in page['parts']]}


def _read(path):
    # WHY newline='' and surrogatepass: his words can hold a carriage return or half an emoji, and must survive both ways.
    with open(path, encoding='utf-8', errors='surrogatepass', newline='') as f:
        return f.read()


def _write(path, text):
    fd, tmp = tempfile.mkstemp(prefix=os.path.basename(path) + '.', suffix='.tmp', dir=os.path.dirname(path))
    try:
        with os.fdopen(fd, 'w', encoding='utf-8', errors='surrogatepass', newline='') as f:
            f.write(text)
        os.replace(tmp, path)
    except BaseException:
        with contextlib.suppress(OSError):
            os.remove(tmp)
        raise


def page_path(where):
    """The decisions.md for a loaded spec, a deck file, a folder or the page itself; None when there is none."""
    base = where['_base'] if isinstance(where, dict) else where if os.path.isdir(where) else os.path.dirname(os.path.abspath(where))
    path = os.path.join(os.path.abspath(base), PAGE)
    return path if os.path.isfile(path) else None


@contextlib.contextmanager
def _locked(path):
    """The deck server copies a Submit while a session may be filing: one writer at a time. The folder itself is locked, so no file is left."""
    fd = os.open(os.path.dirname(path), os.O_RDONLY) if fcntl else None
    try:
        if fd is not None:
            fcntl.flock(fd, fcntl.LOCK_EX)
        yield
    finally:
        if fd is not None:
            os.close(fd)


class Book:
    """The page, its history and the answers waiting to get on it, as one thing."""

    def __init__(self, path):
        self.path, base = path, os.path.dirname(path)
        self.hpath, self.wpath = os.path.join(base, HISTORY), os.path.join(base, WAITING)
        self.page = parse_page(_read(path))
        self.top, self.past = parse_history(_read(self.hpath)) if os.path.exists(self.hpath) else (
            [f'# {self.page["title"]}: replaced decisions', 'Not current. Do not build from this page.'], [])
        self.batches = read_waiting(self.wpath)
        # WHY the page wins: the history is written first, so a crash between the two leaves an entry on both.
        for p in self.past:
            p['entries'] = [e for e in p['entries'] if e['id'] not in self.entries()]
        self.last = max([int(e['id'][1:]) for e in [*self.entries().values(), *self.history()]] + [0])

    def history(self):
        return [e for p in self.past for e in p['entries']]

    def entries(self):
        return {e['id']: e for p in self.page['parts'] for e in p['entries']}

    def part(self, pid):
        p = next((p for p in self.page['parts'] if p['id'] == pid), None)
        if not p and pid == UNSORTED:
            p = {'id': UNSORTED, 'name': 'Not filed yet', 'state': 'current', 'entries': []}
            self.page['parts'].append(p)
        return p

    def part_of(self, eid):
        return next(p for p in self.page['parts'] if any(e['id'] == eid for e in p['entries']))

    def give_id(self, e):
        self.last += 1
        e['id'] = f'D{self.last}'
        return e

    def split(self, eid, rows):
        """Part of a many-row tick entry as an entry of its own, right after it; the entry itself when `rows` is all of it."""
        e = self.entries()[eid]
        mine = tick_rows(e)
        lost = [r for r in rows if r not in mine]
        if lost or not rows:
            raise DecisionsError(f'{eid} has no row {", ".join(lost) or "given"}; its rows are: {", ".join(mine) or "none (it is not a ticked list)"}')
        if len(rows) == len(mine):
            return e
        new = self.give_id(_only(e, rows))
        new.pop('clash', None)
        e.update(_only(e, [r for r in mine if r not in rows]))
        at = self.part_of(eid)['entries']
        at.insert(at.index(e) + 1, new)
        return new

    def retire(self, eid, by, why):
        p, e = self.part_of(eid), self.entries()[eid]
        p['entries'].remove(e)
        e.pop('clash', None)
        e['notes'] = _lasting(e)
        if not any(h['id'] == p['id'] for h in self.past):
            self.past.append({'id': p['id'], 'entries': []})
        next(h for h in self.past if h['id'] == p['id'])['entries'].append({**e, 'replaced-by': [by, one_line(why)]})
        for o in self.entries().values():   # a clash is over once either side is gone
            if (o.get('clash') or [None])[0] == eid:
                o.pop('clash')

    def save(self):
        if self.past:
            _write(self.hpath, history_text(self.top, self.past))
        _write(self.path, page_text(self.page))
        write_waiting(self.wpath, self.batches)


def too_long(p):
    """Why this part cannot be delivered whole, or None."""
    n, most = len(part_text(p)), EVERYWHERE_MAX if p['id'] == EVERYWHERE else PART_MAX
    if p['id'] == UNSORTED or n <= most:
        return None
    alone = next((e['id'] for e in p['entries'] if len(tick_rows(e)) < 2 and len(part_text({**p, 'entries': [e]})) > PART_MAX), None)   # one answer that cannot be split
    if alone and p['id'] != EVERYWHERE and len(p['entries']) == 1:
        return None
    if alone:
        return (f'the part "{p["id"]}" would be {n:,} characters, and {alone} by itself fills the {most:,} it holds. Never cut his words: give {alone} a part of its own, '
                f'where one answer may be any length (`decisions part <deck> <id> --name ...`, then file it there)')
    return (f'the part "{p["id"]}" would be {n:,} characters; an agent can be given at most {most:,}. Split it, never shorten it; the text he approved counts and is never trimmed: '
            + ('move entries not every helper needs to another part' if p['id'] == EVERYWHERE else 'add a part (`decisions part`) and move some entries there')
            + ' (`decisions file <deck> D4,D9 <part> new`; some rows of a ticked list: `D9/row+row`)')


def read_waiting(path):
    try:
        w = json.loads(_read(path))
        if not isinstance(w, list):
            raise ValueError('not a list')
        return w
    except FileNotFoundError:
        return []
    except ValueError as e:
        raise DecisionsError(f'{WAITING} cannot be read ({e}); it holds answers of his, so repair it, never delete it')


def write_waiting(path, batches):
    if batches:
        _write(path, json.dumps(batches, ensure_ascii=False, indent=1))
    else:
        with contextlib.suppress(FileNotFoundError):
            os.remove(path)


# ── what a submitted deck says ───────────────────────────────────────────────────────────────────

def one_line(t):
    return ' '.join(str(t or '').split())


def _join(head, tail):
    head = one_line(head)
    return head + (' ' if head[-1:] in '.?!:' else ': ') + tail


def _ticks(step, head, rows, how=TICKED):
    return {'source': step + '/' + '+'.join(rows), 'plain': head + HEAD + SEP.join(rows.values()) + how}


def tick_rows(e):
    """{row id: its words} of a ticked or accepted list's entry; {} for any other entry."""
    ids, (_, sep, rest) = e['source'].partition('/')[2].split('+'), e['plain'].partition(HEAD)
    how = next((h for h in (TICKED, ACCEPTED) if rest.endswith(h)), None)
    texts = rest.removesuffix(how or '').split(SEP)
    return dict(zip(ids, texts)) if sep and how and ids[0] and e['words'] is None and len(ids) == len(texts) else {}


def _only(e, rows):
    """A ticked list's entry cut down to some of its rows, each with its own text."""
    keep = {r: t for r, t in tick_rows(e).items() if r in rows}
    how = ACCEPTED if e['plain'].endswith(ACCEPTED) else TICKED
    mine = [n for n in e.get('notes') or [] for m in [COPIED_RE.match(n)] if not (m and m[1]) or m[1] in keep]
    return {**e, **_ticks(e['source'].partition('/')[0], e['plain'].partition(HEAD)[0], keep, how), 'notes': mine}


# ── the deck's own text under an answer without his words ────────────────────────────────────────

def _slug(rid):
    return re.sub(r'[^A-Za-z0-9_.-]+', '-', str(rid))[:40]


def _bare(t):
    return ' '.join(re.findall(r'\w+', t.casefold())) or t


def _copied(pairs, plain='', yes=True):
    """Remark lines from (kind, the deck's text), nothing said twice: neither what the plain line says nor what a longer or earlier line does."""
    pairs = [(kind, one_line(t)) for kind, t in pairs if one_line(t)]
    several = any(kind == 'option' for kind, _ in pairs)

    def said(i):
        kind, t = pairs[i]
        if kind.startswith('option') and several:   # two picked options may share a drawback
            return False
        # A row's text is weighed against that row's only, since rows can be filed apart, and nothing approved is left to a line that says it was not.
        others = [u for n, (k, u) in enumerate(pairs) if n != i and (k == kind or not kind.startswith('row ')) and (k != PROPOSED or kind == PROPOSED) and (len(_bare(u)) > len(_bare(t)) or n < i)]
        return any(f' {_bare(t)} ' in f' {_bare(u)} ' for u in [plain, *others])
    return [(kind if kind == PROPOSED else f'{"Approved" if yes else "Not approved"} {kind}: ') + t for i, (kind, t) in enumerate(pairs) if not said(i)]


def _card_text(st):
    return [(k, st.get(f)) for k, f in (('proposal', 'proposal'), ('change', 'changed'), ('notice', 'notice'), ('measure', 'measured'), ('risk', 'risk'), ('screen', 'screen'))] + [
        ('state', f'{SCREEN_STATES.get(k, k)} never happens here: {why}') for k, why in (st.get('cannot') or {}).items()] + [
        ('state', f'{SCREEN_STATES.get(k, k)} looks as it does in the app today: {why}') for k, why in (st.get('unchanged') or {}).items()]


def _option_text(st, ids):
    picked = [o for o in st.get('options') or st.get('variants') or [] if isinstance(o, dict) and o.get('id') in ids]
    # WHY two labels: the recommended option is the card's proposal, and picking another may turn it down, or keep what holds for every option.
    out = [('proposal' if all(o.get('recommended') for o in picked) else PROPOSED, st.get('proposal'))] if picked else []
    for o in picked:
        out += [('option', o.get('label'))] if len(picked) > 1 else []
        out += [('option text', o.get('summary') or o.get('description'))] + [('option pro', t) for t in o.get('pros') or []] + [('option con', t) for t in o.get('cons') or []]
        out += [('option measure', o.get('measured')), ('option cost', o.get('cost')), ('option risk', o.get('risk'))]
    return out


def _row_text(c):
    more = c.get('more') if isinstance(c.get('more'), dict) else {'does': c.get('more')}
    then = '' if _bare(one_line(c.get('then'))) in _bare(one_line(c.get('call'))) else c.get('then')
    why = (f'{c["when"]}: {then}' if then else c['when']) if c.get('when') else c.get('why')
    return [(f'row {_slug(c.get("id"))}', t) for t in (why, c.get('differs'), c.get('not_compared'), more.get('does'), more.get('change'))]


PIC_RE = re.compile(r'(?:(row|option) (.+?))??(?: ?(before)| ?(screen|approved|finished) (\d+))?')   # the names page.js saves an area under


def _pictures(x):
    return [x.get('picture')] + [s.get('picture') for s in x.get('screens') or [] if isinstance(s, dict)]


def _marked(spec, st, pic):
    """(the row or None, the picture's file or None, what it shows) for an area he drew."""
    kind, xid, before, group, n = PIC_RE.fullmatch(pic).groups() if PIC_RE.fullmatch(pic) else (None,) * 5
    x = next((o for o in st.get('calls' if kind == 'row' else 'options') or [] if isinstance(o, dict) and o.get('id') == xid), None) if kind else None
    row, about = (x if kind == 'row' else None), one_line((x or {}).get('label') or (x or {}).get('call')) or 'the picture'
    if not group:
        return row, (x or st).get('before' if before else 'picture'), about
    if group == 'screen':
        shots = [(label_of(s), s.get('picture')) for s in (x or st).get('screens') or [] if isinstance(s, dict)]
    else:
        card = next((s for s in spec['steps'] if x and s.get('id') == x.get('approved')), None)
        shots = _approved_pictures(card, step_info(spec)) if card else []
        if group == 'finished':
            done = x.get('finished') if x else None
            shots = [(label, done.get(label) if isinstance(done, dict) else done) for label, _ in shots]
    label, file = shots[int(n) - 1] if 0 < int(n) <= len(shots) else ('', None)
    said = {'screen': '', 'approved': 'approved picture', 'finished': 'finished screen'}[group]
    return row, file, ', '.join(t for t in ((about if x else ''), ' '.join(t for t in (said, f'“{label}”' if label else '') if t)) if t) or about


def _day(stamp):
    """The day it was where he sits; the stamps are UTC."""
    try:
        return datetime.datetime.fromisoformat(stamp.replace('Z', '+00:00')).astimezone().strftime('%Y-%m-%d')
    except (AttributeError, ValueError):
        return time.strftime('%Y-%m-%d')


def _as_he_saw_it(spec, state):
    """(the steps of the build he answered, whether they are certainly those). The file may have been edited since (`serve --no-build`)."""
    built = state.get('built')
    if isinstance(built, dict) and built.get('spec_sha256'):
        from .choices import fold_choices
        from .gate import as_he_saw_it
        old = as_he_saw_it(os.path.join(spec['_base'], spec['_stem'] + '.json'), built)[0]
        if isinstance(old, dict) and isinstance(old.get('steps'), list):
            return fold_choices(old)['steps'], True
        return spec['steps'], False
    return spec['steps'], True


def _checks_set(a):
    """The checks he switched on or off himself. How a check came out is not a decision."""
    return {k: r for k, r in (a.get('results') or {}).items() if r in ('run', 'skip')}


def _step_entries(st, a, key, spec):
    """His saved answer to one step as entries, or [] when he only passed over it."""
    out, title, base = [], st.get('headline') or st.get('id'), spec['_base']
    calls = {c.get('id'): c for c in st.get('calls') or [] if isinstance(c, dict)}
    alone = not any(a.get(k) for k in ('text', 'note', 'marks', 'edits', 'changes', 'asks', 'results', 'attach'))   # nothing of his own anywhere on the step
    rel = lambda p: os.path.relpath(p, base) if os.path.isabs(p) else p   # noqa: E731

    def add(source, plain, words=None, pics=(), box=None, how='answered', text=(), yes=True, easy=False):
        pics = [p for p in pics if p]
        for p in (a.get('attach') or {}).get(box) or []:
            pics.append(rel(p.get('path') or ''))
        more = f' (also: {", ".join(pics[1:])})' if pics[1:] else ''
        words = words if isinstance(words, str) and words.strip() else None
        out.append({'source': source, 'pic': one_line(pics[0]) if pics else 'none', 'plain': one_line(plain) + more + ('' if words else f' ({how})'), 'words': words,
                    'notes': _copied(text, one_line(plain), yes), 'easy': easy and alone})

    def row(rid):
        return f'{key}/{_slug(rid)}'

    def listed(ids, how):
        said = {_slug(r): one_line(calls[r].get('call') or r).replace('•', '-') for r in ids}
        if said:
            e = {**_ticks(key, one_line(title).replace(HEAD, ' - '), said, how), 'pic': 'none', 'words': None}
            out.append({**e, 'notes': _copied([t for r in ids for t in _row_text(calls[r])], e['plain']), 'easy': alone})

    # WHY `accepted`: the page then wrote the Yes itself because he moved on, so it approves nothing.
    v, note = 'skip' if a.get('accepted') else a.get('v') or 'skip', a.get('note')
    if tickable(st):
        states = row_states(st, {**a, 'accepted': False})
        listed([r for r, v_ in states.items() if v_ == 'ok' and (a.get('ok') or {}).get(r)], TICKED)
        if v == 'yes' and 'ok' not in a:   # the "All fine" button of older decks
            listed([r for r, v_ in states.items() if v_ != 'changed' and r not in (a.get('edits') or {}) and r not in (a.get('asks') or [])], ACCEPTED)
    texts = [t for t in (a.get('text'), note) if isinstance(t, str) and t.strip()]
    text = _card_text(st) if v in ('yes', 'no') and not a.get('dk') and not calls and not st.get('none') else []
    if v == 'pick' or v == 'picks':
        ids = [a.get('pick')] if v == 'pick' else a.get('picks') or []
        pics = [p for o in st.get('options') or [] if isinstance(o, dict) and o.get('id') in ids for p in _pictures(o)]
        said, text = 'He picked: ' + answer_view(st, {k: a.get(k) for k in ('v', 'pick', 'picks')})[0], _option_text(st, ids)
    elif v == 'wrote':
        said, pics = 'He wrote his own answer.', []
    elif calls:
        # An accepted list says itself in its rows, and a background list asks nothing.
        said, pics = 'No.' if v == 'no' else None, []
    elif v == 'skip':
        said, pics = None, []
    else:
        said = "Don't know." if a.get('dk') else (st.get(v) if isinstance(st.get(v), str) else answer_view(st, a)[0]) + '.'
        pics = _pictures(st)
    attached = [k for k in ('text', 'note') if (a.get('attach') or {}).get(k)]
    # WHY not a bare "other" beside marks or edits: `v` is then only how the page says "something here was changed"; the entries below carry it.
    if texts or attached or (said and not (v == 'other' and (a.get('marks') or a.get('edits')))):
        add(key, _join(title, said or 'He left a note.'), '\n\n'.join(texts), pics, attached[0] if attached else None, 'picked' if v in ('pick', 'picks') else 'answered', text, v != 'no', v in ('yes', 'pick', 'picks') and not a.get('dk'))
    for k, t in (a.get('changes') or {}).items():
        c = calls.get(k) or {}
        add(row(k), 'He asked for a change to: ' + (c.get('call') or k), t, [c.get('picture')], f'change:{k}')
    for m in a.get('marks') or []:
        c, file, about = _marked(spec, st, m.get('pic') or '')
        about = about if c else _join(title, about)
        add(row(c['id']) if c else key, f'An area he marked on the picture ({m.get("x")}% from the left, {m.get("y")}% down) for: {about}', m.get('text'),
            [file] + [rel(p.get('path') or '') for p in m.get('attach') or []])
    for k, t in (a.get('edits') or {}).items():
        was, now = (t.get('from'), t.get('to')) if isinstance(t, dict) else ((calls.get(k) or {}).get('call') or k, t)
        seen = f' (seen with: {t["state"]})' if isinstance(t, dict) and t.get('state') else ''
        add(row(k), f'He reworded “{was}”{seen} to:', now)
    for k, r in _checks_set(a).items():
        add(row(k), f'He set this to {RESULTS[r]}: {(calls.get(k) or {}).get("call") or k}', text=_row_text(calls.get(k) or {'id': k}), yes=r == 'run')
    for k in a.get('asks') or []:
        add(row(k), f'He wants more context on: {(calls.get(k) or {}).get("call") or k}')
    return out


def step_parts(spec):
    """{<deck>#<step>: the part its answers belong to}, from `part` on the step or else on its page."""
    out, page = {}, None
    for st in spec['steps']:
        page = st.get('part') if is_page(st) else page
        if not is_page(st) and (st.get('part') or page):
            out[f'{spec.get("key")}#{st["id"]}'] = st.get('part') or page
    return out


def _sent_before(spec, state):
    """What his previous submit of this same build said, by step: {key: entries}. The deck server keeps that submit as a file of its own."""
    for path in glob.glob(os.path.join(glob.escape(spec['_base']), glob.escape(spec['_stem']) + '.answers.*.json')) if state.get('sent_before') else []:
        with contextlib.suppress(OSError, ValueError, AttributeError):
            was = json.loads(_read(path))
            if was.get('submitted') == state['sent_before']:
                return {g['key']: g['entries'] for g in groups_of(spec, {**was, 'sent_before': None})['groups']}
    return {}


def groups_of(spec, state):
    """One group per step or comment he answered: {'key', 'rows', 'whole', 'decided', 'was', 'entries'}. `rows`: the list rows this answer speaks
    for (None: the whole step), so a row he did not look at this time keeps what he said about it before. `whole` (the step) and `decided` (its
    rows): what he chose anew; a bare comment chooses nothing, so his earlier choice stays until the session files the comment.
    `was`: what he said there the first time, when he sends the same build again to correct it."""
    deck, again, out = spec.get('key') or state.get('deck'), bool(state.get('sent_before')), []
    day, settled = _day(state.get('submitted')), settled_ids(spec, state)
    steps, sure = _as_he_saw_it(spec, state)
    seen = {**spec, 'steps': steps}
    pages, parts = {st['id']: st.get('page') for st in steps if is_page(st)}, {**step_parts({**seen, 'key': deck}), **step_parts({**spec, 'key': deck})}
    was = _sent_before(spec, state)

    def put(key, entries, rows=None, whole=False, decided=()):
        if entries:
            out.append({'key': key, 'rows': rows, 'whole': whole, 'decided': sorted(decided), 'part': parts.get(key), 'was': was.get(key) or [], 'entries': [{'date': day, **e} for e in entries]})
    for st in steps:
        a = (state.get('answers') or {}).get(st.get('id'))
        if is_page(st) or st.get('id') in settled or not isinstance(a, dict):
            continue
        key = f'{deck}#{st["id"]}'
        entries = _step_entries(st, a, key, seen)
        if not sure or st.get('settles'):   # which side of a clash he took is for the session to file
            entries = [{**e, 'easy': False} for e in entries]
        if not sure:
            entries = [{**e, 'notes': [UNSURE] if e['notes'] else []} for e in entries]
        rows = sorted({r for e in entries if '/' in e['source'] for r in e['source'].partition('/')[2].split('+')}) if st.get('calls') else None
        put(key, entries, rows, a.get('v') in CHOSE and not a.get('dk') and not a.get('accepted'), {r for e in entries for r in tick_rows(e)} | {_slug(r) for r in _checks_set(a)})
    boxes = [(k, f'{ABOUT[0]}{pages.get(k) or k}”:', (state.get('pageNotes') or {}).get(k), (state.get('pageAttach') or {}).get(k))
             for k in {**(state.get('pageNotes') or {}), **(state.get('pageAttach') or {})}]
    for k, plain, words, pics in boxes + [('general', ABOUT[1], state.get('notes'), state.get('notesAttach'))]:
        if (words or '').strip() or pics:
            put(f'{deck}#{k}', _step_entries({'headline': plain}, {'note': words, 'attach': {'note': pics}}, f'{deck}#{k}', seen))
    return {'again': again, 'groups': out}


def _same_text(a, b, row=None):
    """Is the deck's text under two entries (or under one row of both) the same? An entry without any cannot differ: it was filed before
    text was copied, or by hand."""
    x, y = ([n for n in e.get('notes') or [] for m in [COPIED_RE.match(n)] if m and row in (None, m[1])] for e in (a, b))
    return not x or not y or x == y


def _rows(e):
    return [r for r in e['source'].partition('/')[2].split('+') if r]


def beside(book, e):
    """The filed entries about the same question or row of a deck as this one: his comment has not replaced them, so someone must say how they stand."""
    (step, _, _), rows = e['source'].partition('/'), set(_rows(e))
    if step.startswith('chat:') or e['plain'].startswith(ABOUT):
        return []
    return [o['id'] for p in book.page['parts'] if p['id'] != UNSORTED for o in p['entries']
            if o is not e and o['source'].partition('/')[0] == step and (not rows or not _rows(o) or rows & set(_rows(o)))]


def _same(a, b):
    return all(a[k] == b[k] for k in ('source', 'plain', 'words')) and _same_text(a, b)


def file_easy(book, parts):
    """File every waiting entry he only accepted, where its part is known: the one its step names, that of an entry on the same question, or the only one
    there is. The others are marked with that part."""
    ids = [p['id'] for p in book.page['parts'] if p['id'] != UNSORTED]
    only = [i for i in ids if i != EVERYWHERE] or ids
    for e in list(book.part(UNSORTED)['entries']):
        pid = parts.get(e['source'].partition('/')[0]) or next(iter({book.part_of(i)['id'] for i in beside(book, e)}), None) or (only[0] if len(only) == 1 else None)
        if pid not in ids:
            continue
        easy, notes = EASY in (e.get('notes') or []), _lasting(e)
        e['notes'] = [n for n in e.get('notes') or [] if not n.startswith(FOR)] + [FOR + pid]   # so whoever is given that part hears of it
        if not easy or beside(book, e):
            continue
        to = book.part(pid)
        if not too_long({**to, 'entries': [*to['entries'], {**e, 'notes': notes}]}):
            book.part(UNSORTED)['entries'].remove(e)
            to['entries'].append({**e, 'notes': notes})


def place(book, batch):
    """Put one submit's answers on the page as unsorted entries and move what they replace to the history. Returns the new ids.
    Placing the same submit twice changes nothing. What he only accepted is filed at once where its part is known."""
    made, parts = [], {}
    for g in batch['groups']:
        def on_step(e):
            return e['source'] == g['key'] or e['source'].startswith(g['key'] + '/')
        now = [e for e in book.entries().values() if on_step(e)]
        # WHY only on a re-send: the page hands him his old answers again, and one that chat has since replaced must not come back.
        # In a new round the same answer means he changed his mind back.
        old = [e for e in book.history() if on_step(e)] if batch['again'] else []
        held, kept, new = {}, set(), []   # row -> the entry already saying it; whole entries already saying it
        for n in g['entries']:
            ticks = tick_rows(n)
            if ticks:
                for r, t in list(ticks.items()):
                    e = next((e for e in now if tick_rows(e).get(r) == t and _same_text(e, n, r)), None)
                    if e:
                        held[r] = e['id']
                    if e or (any(tick_rows(h).get(r) == t and _same_text(h, n, r) for h in old) and not any(r in e['source'].partition('/')[2].split('+') for e in now)):
                        ticks.pop(r)
                if ticks:
                    new.append(_only(n, ticks))
                continue
            e = next((e for e in now if e['id'] not in kept and _same(e, n)), None)
            if e:
                kept.add(e['id'])
            elif not (any(_same(h, n) for h in old) and not any(e['source'] == n['source'] for e in now)):
                new.append(dict(n))
        for n in new:
            if n.pop('easy', False):
                n['notes'] = [*(n.get('notes') or []), EASY]
            book.part(UNSORTED)['entries'].append(book.give_id(n))
            made.append(n['id'])
        by = {**held, **{r: n['id'] for n in new for r in n['source'].partition('/')[2].split('+') if r}}
        anyone = next(iter([n['id'] for n in new] + list(held.values()) + sorted(kept)), None)
        for e in now if anyone else []:
            rows, ticks = _rows(e), tick_rows(e)
            whole = g['whole'] or any(_same(e, w) for w in g['was'])
            anew = [r for r in rows if r in g['decided'] or (any(tick_rows(w).get(r) == ticks[r] for w in g['was']) if r in ticks else whole and not g['whole'])]
            stale = [r for r in (rows if g['rows'] is None and whole else anew) if (g['rows'] is None or r in g['rows']) and held.get(r) != e['id']]
            if e['id'] in kept or not (stale if rows else whole):
                continue
            gone = book.split(e['id'], stale) if tick_rows(e) else e
            parts[g['key']] = book.part_of(e['id'])['id']
            book.retire(gone['id'], next((by[r] for r in stale if r in by), anyone), f'He answered this again on {g["entries"][0]["date"]}.')
        if g.get('part'):
            parts[g['key']] = g['part']
    file_easy(book, parts)
    return made


def settle(path, spec=None):
    """Open the page, bring in every answer still waiting, save. Returns (book, new ids). A submit that could not be read at the time waits as
    his whole saved state, and needs the deck to be tried again."""
    book = Book(path)
    ready = [groups_of(spec, b['state']) if 'state' in b and spec else b for b in book.batches]
    book.batches = [b for b in ready if 'state' in b]
    made = [i for b in ready if 'state' not in b for i in place(book, b)]
    if len(book.batches) < len(ready):
        book.save()
    return book, made


def copy_submit(spec, state, log=print):
    """Called on every Submit. Never raises: whatever is wrong with the page, his submit is already saved and must go through."""
    path = page_path(spec) if is_grows(spec) else None
    if not path:
        return
    broke = None
    try:
        try:
            batch = groups_of(spec, state)
        except Exception as e:   # noqa: BLE001
            batch, broke = {'state': state}, e
        with _locked(path):
            wpath = os.path.join(os.path.dirname(path), WAITING)
            write_waiting(wpath, read_waiting(wpath) + [batch])
            book, made = settle(path)
        if broke:
            raise broke
        where = {i: book.part_of(i)['id'] for i in made if i in book.entries()}
        done = [f'{", ".join(i for i in where if where[i] == p)} under {p}' for p in dict.fromkeys(where.values()) if p != UNSORTED]
        wait = [i for i in where if where[i] == UNSORTED]
        log(f'[deck] his answers are on {PAGE}. ' + (f'Only accepted, so filed by itself: {"; ".join(done)}. ' if done else '') + (f'For you to file: {", ".join(wait)}' if wait else 'Nothing to file' if done else 'nothing new'))
    except Exception as e:   # noqa: BLE001
        log(f'[deck] his answers are saved, but not on {PAGE} yet: {e}. The next build says so again.')


# ── what he typed in chat ────────────────────────────────────────────────────────────────────────

NOT_HIS = re.compile(r'\s*(?:<(?:local-command|bash-|task-notification|system-reminder|agent-message|cross-session-message|user-prompt-submit-hook|artifact-content)'
                     r'|Another Claude session|This session is being continued|Stop hook feedback|Caveat:|\[(?:Request interrupted|Image:|Your previous response|Cross-session))')
COMMAND = re.compile(r'\s*<command-(?:name|message)>')


def find_transcript(given=None):
    """(path, None), or (None, why not)."""
    if given:
        return (given, None) if os.path.isfile(given) else (None, f'no chat record at {given}')
    sid = os.environ.get('CLAUDE_CODE_SESSION_ID')
    if not sid:
        return None, 'CLAUDE_CODE_SESSION_ID is not set'
    home = os.environ.get('CLAUDE_CONFIG_DIR') or os.path.expanduser('~/.claude')
    found = glob.glob(os.path.join(glob.escape(home), 'projects', '*', glob.escape(sid) + '.jsonl'))
    return (found[0], None) if found else (None, f'no chat record for {sid} under {home}/projects')


DECLINED = "The user doesn't want to proceed with this tool use."
HE_SAID = re.compile(r'To tell you how to proceed, the user said:\n(.*?)(?:\n\nNote: The user\'s next message may contain a correction or preference\.[^\n]*)?\Z', re.S)


def _in_a_result(o, blocks):
    """His words inside a tool result: [{'id', 'text', 'words', 'plain'}]. One per pop-up question, since each may belong to another part."""
    r, asked = o.get('toolUseResult'), []
    # WHY not with afkTimeoutMs: the pop-up closed by itself, so what was marked in it was never sent.
    if isinstance(r, dict) and isinstance(r.get('answers'), dict) and isinstance(r.get('questions'), list) and not r.get('afkTimeoutMs'):
        for q in r['questions']:
            q = q if isinstance(q, dict) else {}
            a, note = r['answers'].get(q.get('question')), ((r.get('annotations') or {}).get(q.get('question')) or {}).get('notes')
            note = note if isinstance(note, str) and note.strip() else None
            if not (isinstance(a, str) and a.strip()):
                if not note:
                    continue
                a = ''
            left, picked = a, []   # several picks arrive as "label, label", and a label may hold a comma
            for label in sorted((str(x.get('label')) for x in q.get('options') or [] if isinstance(x, dict)), key=len, reverse=True):
                if a == label or q.get('multiSelect'):
                    left, found = re.subn(rf'(^|, ){re.escape(label)}(?=, |$)', '', left, count=1)
                    picked += [label] * found
            typed = a if left.strip(', ') else None
            said = 'He wrote his own answer.' if typed else 'He picked: ' + one_line(a) if a else 'He left a note.'
            words = '\n\n'.join(t for t in (typed, note) if t) or None
            options = [{**x, 'id': str(x.get('label'))} for x in q.get('options') or [] if isinstance(x, dict)]
            asked.append({'words': words, 'plain': _join(q['question'], said) + ('' if words else ' (picked)'), 'notes': [] if typed else _copied(_option_text({'options': options}, picked))})
        if isinstance(r.get('response'), str) and r['response'].strip():
            asked.append({'words': r['response'], 'plain': _join('Below the questions in a pop-up', 'He wrote this.')})
        return [{'id': o['uuid'] + (f'/{n}' if len(asked) > 1 else ''), 'text': m['plain'] + ('\n' + m['words'] if m['words'] else ''), **m} for n, m in enumerate(asked, 1)]
    for b in blocks:
        t = b.get('content')
        t = '\n'.join(x.get('text') or '' for x in t if isinstance(x, dict)) if isinstance(t, list) else t
        m = HE_SAID.search(t) if b.get('type') == 'tool_result' and b.get('is_error') and isinstance(t, str) and t.startswith(DECLINED) else None
        if m and m[1].strip():
            asked.append({'id': o['uuid'], 'text': m[1], 'words': m[1], 'plain': 'Said while refusing a step.'})
    return asked


def his_messages(path):
    """[{'id', 'at', 'text'}], oldest first: what he typed, and with 'words' and 'plain' what he answered in a pop-up or said while refusing a step.
    A message sent while the agent works is an attachment, not a user line."""
    out = []
    with open(path, encoding='utf-8', errors='replace') as f:
        for line in f:
            if '"user"' not in line and '"queued_command"' not in line:
                continue
            try:
                o = json.loads(line)
            except ValueError:
                continue
            if not isinstance(o, dict) or o.get('isSidechain'):
                continue
            q = o.get('attachment') if o.get('type') == 'attachment' else None
            if isinstance(q, dict) and q.get('type') == 'queued_command' and q.get('commandMode') in (None, 'prompt'):
                src, content = q, q.get('prompt')
            elif o.get('type') == 'user' and isinstance(o.get('message'), dict):
                src, content = o, o['message'].get('content')
            else:
                continue
            origin = (src.get('origin') or {}).get('kind') if isinstance(src.get('origin') or {}, dict) else 'other'
            if any(src.get(k) for k in ('isMeta', 'isCompactSummary', 'isVisibleInTranscriptOnly')) or src.get('promptSource') == 'system' or origin not in (None, 'human'):
                continue
            if isinstance(content, list):
                blocks = [b for b in content if isinstance(b, dict)]
                if any(b.get('type') == 'tool_result' for b in blocks):
                    out += [{'at': o.get('timestamp') or '', **m} for m in _in_a_result(o, blocks)] if o.get('uuid') else []
                    continue
                content = '\n'.join(b.get('text') or '' for b in blocks if b.get('type') == 'text' and not NOT_HIS.match(b.get('text') or ''))
            text = re.sub(r'<system-reminder>.*?</system-reminder>', '', content, flags=re.S) if isinstance(content, str) else ''
            if COMMAND.match(text):   # a slash command: the words he typed after it are his
                m = re.search(r'<command-args>(.*?)</command-args>', text, re.S)
                text = m[1] if m else ''
            elif origin is None and NOT_HIS.match(text):
                continue
            if text.strip() and o.get('uuid'):
                out.append({'id': o['uuid'], 'at': o.get('timestamp') or '', 'text': text})
    return out


def state_file(session):
    base = os.environ.get('YOUCODED_DECISIONS_STATE') or os.path.join(
        os.environ.get('XDG_STATE_HOME') or os.path.expanduser('~/.local/state'), 'youcoded', 'decision-pages')
    return os.path.join(base, re.sub(r'[^\w.-]', '-', session) + '.json')


def read_state(session):
    try:
        s = json.loads(_read(state_file(session)))
        return s if isinstance(s, dict) else {}
    except (OSError, ValueError):
        return {}


def _write_state(session, s):
    os.makedirs(os.path.dirname(state_file(session)), exist_ok=True)
    _write(state_file(session), json.dumps(s, indent=1))


def record_session(spec):
    """Remember that this chat works on this deck's page (see the top of this file for who reads it)."""
    path, sid = page_path(spec) if is_grows(spec) else None, os.environ.get('CLAUDE_CODE_SESSION_ID')
    if path and sid:
        with contextlib.suppress(OSError):   # a convenience for later chats; never a reason a deck fails
            _write_state(sid, {**read_state(sid), 'page': path, 'deck': os.path.join(spec['_base'], spec['_stem'] + '.json'),
                               'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})


def _short(mid):
    head, sep, n = mid.partition('/')
    return head[:8] + sep + n


def _is_message(m, ref):
    """Does `ref`, a full or shortened id, name this message? Without its "/2", one answer of several is not named."""
    (a, _, n), (b, _, k) = m['id'].partition('/'), ref.partition('/')
    return a.startswith(b) and n == k


def _session_of(transcript):
    return os.path.splitext(os.path.basename(transcript))[0]


def _left_of(m, filed):
    """What is left of a message once the pieces filed from it are taken out; '' when no letter or digit is."""
    his = m.get('words', m['text'])
    if not filed:
        return m['text']
    if any(e['words'] is None or e['words'] not in (his or '') for e in filed):
        return ''   # filed whole, or by hand in other words
    taken = [False] * len(his)
    for e in filed:
        at, n = his.find(e['words']), len(e['words'])
        taken[at:at + n] = [True] * n
    left = ''.join('\0' if t else c for c, t in zip(his, taken))
    return ' … '.join(t.strip() for t in re.split('\0+', left) if re.search(r'\w', t))


def left_out(path, transcript):
    """His messages in this chat from before the feature began (`chat --from`), which are never asked about."""
    start, all_his = (read_state(_session_of(transcript)).get('from') or {}).get(path), his_messages(transcript)
    return all_his[:next((n for n, m in enumerate(all_his) if m['id'] == start), 0)]


def _say_left_out(path, transcript, deck):
    """One line naming how many messages are not asked about, or ''."""
    early = left_out(path, transcript)
    return early and (f'{len(early)} earlier message{"s" * (len(early) > 1)} of his in this chat {"are" if len(early) > 1 else "is"} left out, as from before this feature (the last: "{one_line(early[-1]["text"])[:80]}"). '
                      f'If it began earlier, name its first message: {_cmd("chat", deck, "--from <id>")}   (every message: {_cmd("chat", deck, "--all")})') or ''


def _start_at(path, transcript, mid):
    """Remember the first message about this feature in this chat."""
    m, s = _find_message(transcript, mid.removeprefix('chat:')), read_state(_session_of(transcript))
    s.setdefault('from', {})[path] = m['id']
    _write_state(_session_of(transcript), s)


def unlooked(book, transcript):
    """His chat messages not yet filed or marked as looked at. Of one filed in pieces, `left` is what no entry holds, and `ids` those entries."""
    looked, out = (read_state(_session_of(transcript)).get('looked') or {}).get(book.path) or [], []
    chats = [e for e in [*book.entries().values(), *book.history()] if e['source'].startswith('chat:') and len(e['source']) > 10]
    early = {m['id'] for m in left_out(book.path, transcript)}
    for m in his_messages(transcript):
        filed = [e for e in chats if _is_message(m, e['source'][5:])]
        left = '' if m['id'] in looked or (m['id'] in early and not filed) else _left_of(m, filed)
        if left:
            out.append({**m, 'left': left, 'ids': [e['id'] for e in filed]})
    return out


# ── what stops a build ───────────────────────────────────────────────────────────────────────────

def _cmd(*args):
    return 'python3 scripts/ui-review/review-cards.py decisions ' + ' '.join(args)


def check(spec):
    """(errors, warnings) for a build of this deck."""
    path = page_path(spec) if is_grows(spec) else None
    if not path:
        return [], []
    deck = shlex.quote(os.path.join(spec['_base'], spec['_stem'] + '.json'))
    try:
        with _locked(path):
            book, _ = settle(path, spec)
            before = page_text(book.page)
            file_easy(book, step_parts(spec))
            if page_text(book.page) != before:
                book.save()
    except Exception as e:   # noqa: BLE001 — a submit that cannot be read must stop the build, not crash it
        more = f' Answers he already sent are safe in {WAITING} and go on the page once this is fixed.' if os.path.exists(os.path.join(os.path.dirname(path), WAITING)) else ''
        return [f'decisions: {e if isinstance(e, DecisionsError) else "his last answers could not be read: " + repr(e)}.{more}'], []
    errors, warnings = [], []
    todo = [e['id'] for e in book.part(UNSORTED)['entries']]
    if todo:
        errors.append(f'decisions: {len(todo)} of his answers are not filed: {", ".join(todo)}. Read them: {_cmd("show", deck, UNSORTED)}   '
                      f'then file each: {_cmd("file", deck, todo[0], "<part> new")}   (or "<part> replaces Dn --why ...")')
        if any(EASY in (e.get('notes') or []) for e in book.part(UNSORTED)['entries']):
            errors[-1] += '. Those marked "Only accepted" file themselves at the next build if their step, or its page, says "part": "<part>"'
    have = [p['id'] for p in book.page['parts']]
    errors += [f'decisions: {k.partition("#")[2]} says its answers belong to "part": "{v}", and there is no part "{v}"; the parts are: {", ".join(i for i in have if i != UNSORTED) or "none yet"}'
               for k, v in step_parts(spec).items() if v not in have or v == UNSORTED]
    for e in book.part(UNSORTED)['entries']:
        if beside(book, e):
            errors.append(f'decisions: {e["id"]} is about the same question as {", ".join(beside(book, e))}, which still counts. File {e["id"]} as "replaces Dn --why ..." if it changes that, '
                          '"new" if both hold, or "clash Dn --why ..." if that is unclear')
    errors += [f'decisions: {why}' for why in map(too_long, book.page['parts']) if why]
    transcript, why = find_transcript()
    if transcript:
        left = unlooked(book, transcript)
        if left:
            first = f'what is left after {", ".join(left[0]["ids"])}' if left[0]['ids'] else 'first'
            errors.append(f'decisions: {len(left)} of his chat messages have not been looked at, or only in part ({first}: "{one_line(left[0]["left"])[:80]}"). List them: {_cmd("chat", deck)}')
        early = _say_left_out(path, transcript, deck)
        warnings += ['decisions: ' + early] if early else []
    else:
        warnings.append(f'decisions: his chat messages were not checked: {why}')
    info = step_info(spec)
    for e in book.entries().values():
        if not e.get('clash'):
            continue
        asked = [st for st in spec['steps'] if e['id'] in (st.get('settles') or []) and not is_page(st)]
        if not asked:
            errors.append(f'decisions: {e["id"]} clashes with {e["clash"][0]} ({e["clash"][1]}) and no question asks him which wins. Add one to the deck with "settles": ["{e["id"]}"]')
        elif all(info[st['id']]['answered'] for st in asked):
            errors.append(f'decisions: he has answered which of {e["id"]} and {e["clash"][0]} wins ("{asked[0].get("headline", asked[0]["id"])}"). '
                          f'File his answer: {_cmd("file", deck, "Dn <part> replaces", e["id"], "--why ...")}   (or replaces {e["clash"][0]}; or settles {e["id"]}, if both stand)')
    return errors, warnings


# ── review-cards.py decisions ... ────────────────────────────────────────────────────────────────

def add_parser(sub):
    d = sub.add_parser('decisions', help="the feature's page of what he decided (deck/decisions.py)").add_subparsers(dest='action', required=True)

    def action(name, text):
        p = d.add_parser(name, help=text, description=text)
        p.add_argument('deck', help='the growing deck, its folder, or decisions.md itself')
        return p
    s = action('start', 'make an empty page beside the deck')
    s.add_argument('title'); s.add_argument('goal', help='one sentence')
    s.add_argument('--from', dest='first', metavar='ID', help='the first chat message about this feature; earlier ones are never asked about')
    s.add_argument('--all', action='store_true', help='without --from: list every message to choose from, not only the recent ones')
    p = action('show', 'what an agent is given: the goal, the list of parts, `everywhere`, and each part named, word for word')
    p.add_argument('parts', nargs='*', metavar='part'); p.add_argument('--json', action='store_true', help='all of it in pieces, for a program')
    p = d.add_parser('use', help='tie this chat to a page, so it and its helpers are given it', description='tie this chat to a page, or untie it with --none')
    p.add_argument('deck', nargs='?', help='the growing deck, its folder, or decisions.md itself'); p.add_argument('--none', action='store_true')
    p = action('part', 'add a part, rename it, or set its state')
    p.add_argument('id'); p.add_argument('--name'); p.add_argument('--state', choices=STATES)
    p = action('file', 'put an entry, or a chat message, under a part')
    p.add_argument('entry', help='D12, several as D12,D14, some rows of a ticked list as D12/row+row, or chat:<message id>')
    p.add_argument('part')
    p.add_argument('how', choices=('new', 'replaces', 'clash', 'settles'))
    p.add_argument('others', nargs='*', metavar='Dn', help='what it replaces (rows of a ticked list as Dn/row+row), the one it clashes with, or the clash it settles (both stay)')
    p.add_argument('--why', help='one line; needed for replaces and clash')
    p.add_argument('--text', help='an exact piece of the chat message, instead of all of it; what is left stays listed')
    p.add_argument('--about', help='for a chat message: what he was talking about, in one line')
    p = action('chat', 'his chat messages not filed or looked at yet')
    p.add_argument('--from', dest='first', metavar='ID', help='the first message about this feature: earlier ones are left out, and counted')
    p.add_argument('--all', action='store_true', help='list every message of his in this chat, also those left out, filed or looked at')
    r = action('rest', 'none of the rest are decisions: mark the messages up to one as looked at')
    r.add_argument('--through', required=True, help='the last message you read, as `chat` printed it')
    for x in (s, p, r, d.choices['file']):
        x.add_argument('--transcript', help="the chat's .jsonl (default: this chat's)")


def _find_message(transcript, mid):
    hits = [m for m in his_messages(transcript) if _is_message(m, mid)] if len(mid) >= 6 else []
    if len(hits) != 1:
        raise DecisionsError(f'{"no" if not hits else "more than one"} message of his has the id "{mid}" (give at least 6 characters, as `chat` prints them)')
    return hits[0]


def _transcript(a):
    path, why = find_transcript(a.transcript)
    if not path:
        raise DecisionsError(f'{why}; pass --transcript <the chat .jsonl under ~/.claude/projects>')
    return path


def _file(book, a):
    part = book.part(a.part) if a.part != UNSORTED else None
    if not part:
        raise DecisionsError(f'there is no part "{a.part}" to file under; the parts are: {", ".join(p["id"] for p in book.page["parts"] if p["id"] != UNSORTED) or "none yet"}. '
                             f'Add one: {_cmd("part", shlex.quote(a.deck), "<id> --name ...")}')
    if (a.how == 'new') == bool(a.others) or (a.how == 'clash' and len(a.others) != 1):
        raise DecisionsError('say "new", "replaces Dn" (or several), "clash Dn" or "settles Dn"')
    if a.how in ('replaces', 'clash') and not one_line(a.why):
        raise DecisionsError(f'"{a.how}" needs --why, one line')

    def entry(ref):
        eid, _, rows = ref.partition('/')
        if eid not in book.entries():
            old = next((e for e in book.history() if e['id'] == eid), None)
            raise DecisionsError(f'{eid} was already replaced by {old["replaced-by"][0]}' if old else f'there is no {eid} on the page')
        return book.split(eid, rows.split('+')) if rows else book.entries()[eid]
    if a.entry.startswith('chat:'):
        m = _find_message(_transcript(a), a.entry[5:])
        his = m.get('words', m['text'])   # None: he only picked, and the words in `text` are the agent's
        words = his if a.text is None else a.text
        if words is not None and (not words.strip() or words not in (his or '')):
            raise DecisionsError('--text is not an exact piece of that message; copy it letter for letter, or leave it out to file the whole message')
        e = {'date': _day(m['at']), 'source': 'chat:' + m['id'], 'pic': 'none', 'words': words,
             'plain': f'Said in chat, about: {one_line(a.about)}' if one_line(a.about) else 'Said in chat.'}
        if m.get('plain'):
            e['plain'] = _join(a.about, one_line(m['plain'])) if one_line(a.about) else one_line(m['plain'])
            e['notes'] = m.get('notes') or []
        twin = next((x for x in [*book.entries().values(), *book.history()] if x['source'] == e['source'] and x['words'] == words), None)
        if twin:
            raise DecisionsError(f'those words are already filed as {twin["id"]}')
        filed = [book.give_id(e)]
    else:
        if a.text is not None or a.about:
            raise DecisionsError('--text and --about are for chat messages; a deck answer is filed as he gave it')
        filed = [entry(r) for r in dict.fromkeys(a.entry.split(','))]
        for e in filed:
            book.part_of(e['id'])['entries'].remove(e)
            e['notes'] = _lasting(e)
    also = beside(book, filed[0]) if a.how == 'new' else []
    part['entries'] += filed
    e = filed[0]
    if a.how != 'new' and len(filed) > 1:
        raise DecisionsError(f'file one entry at a time with "{a.how}"')
    others = [entry(o) for o in dict.fromkeys(a.others)]
    if e in others:
        raise DecisionsError(f'{e["id"]} cannot replace or clash with itself')
    for o in others:
        if a.how == 'clash':
            e['clash'] = [o['id'], one_line(a.why)]
        elif a.how == 'settles':
            if not o.pop('clash', None):
                raise DecisionsError(f'{o["id"]} is not marked as a clash')
        else:
            book.retire(o['id'], e['id'], a.why)
    if too_long(part):
        raise DecisionsError(too_long(part) + '. Nothing was changed')
    return f'{", ".join(x["id"] for x in filed)} under {a.part}' + (f'; {a.how} {", ".join(o["id"] for o in others)}' if others else '') + (f'. About the same question, and still current: {", ".join(also)}' if also else '') + (
        f'. The build now needs a question with "settles": ["{e["id"]}"]' if a.how == 'clash' else '')


def _use(a, log):
    sid = os.environ.get('CLAUDE_CODE_SESSION_ID')
    if not sid:
        raise DecisionsError('CLAUDE_CODE_SESSION_ID is not set, so there is no chat to tie')
    if bool(a.deck) == a.none:
        raise DecisionsError('name a page, or say --none')
    s = {k: v for k, v in read_state(sid).items() if k not in ('page', 'deck', 'at')}
    if a.none:
        _write_state(sid, s)   # kept even when empty: a forked chat with no file takes its parent's page
        log('this chat is tied to no page now (building or serving a deck that has one ties it again)')
        return 0
    path = page_path(a.deck)
    if not path:
        raise DecisionsError(f'no {PAGE} at or beside {a.deck}')
    title = parse_page(_read(path))['title']
    deck = {'deck': os.path.abspath(a.deck)} if a.deck.endswith('.json') else {}
    _write_state(sid, {**s, 'page': path, **deck, 'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})
    log(f'this chat is tied to "{title}" ({path}). Its helpers are given it from now on; the chat itself from its next start or memory reset. Read it now: {_cmd("show", shlex.quote(path), "<part>")}')
    return 0


def run(a, log=print):
    """One `decisions` command. Returns the exit code; DecisionsError is a refusal that changed nothing."""
    if a.action == 'use':
        return _use(a, log)
    path = page_path(a.deck)
    if a.action == 'start':
        base = a.deck if os.path.isdir(a.deck) else os.path.dirname(os.path.abspath(a.deck))
        if path:
            raise DecisionsError(f'{path} already exists')
        if not one_line(a.title) or not one_line(a.goal):
            raise DecisionsError('give the feature a name and a one-sentence goal')
        path = os.path.join(os.path.abspath(base), PAGE)
        transcript = _transcript(a) if a.first or a.transcript else find_transcript()[0]
        said = his_messages(transcript) if transcript else []
        if a.first:
            _find_message(transcript, a.first.removeprefix('chat:'))
        elif said:
            shown = said if a.all else said[-RECENT:]
            older = f'\n({len(said) - len(shown)} older: add --all)' if len(shown) < len(said) else ''
            raise DecisionsError('name his first message about this feature, usually the one that asked for it, with --from <id>. Earlier ones are then never asked about. His messages in this chat:\n'
                                 + '\n'.join(f'chat:{_short(m["id"])} | {one_line(m["text"])[:160]}' for m in shown) + older)
        _write(path, page_text({'title': one_line(a.title), 'goal': one_line(a.goal), 'parts': [{'id': UNSORTED, 'name': 'Not filed yet', 'state': 'current', 'entries': []}]}))
        log('wrote ' + path)
        if a.first:
            _start_at(path, transcript, a.first)
            early = _say_left_out(path, transcript, shlex.quote(a.deck))
            log(early or 'every message of his in this chat counts as about this feature')
        return 0
    if not path:
        raise DecisionsError(f'no {PAGE} beside {a.deck}. Make one: {_cmd("start", shlex.quote(a.deck), "<feature> <goal>")}')
    if a.action == 'show':
        if a.json:
            log(json.dumps(pieces(path)))
            return 0
        text = deliver(path, a.parts)
        log(text)
        if len(text) > HOOK_MAX:
            print(f'note: {len(text):,} characters; a hook is cut at {HOOK_MAX:,}, so give these parts separately', file=sys.stderr)
        return 0
    with _locked(path):
        book, _ = settle(path)
        if a.action == 'part':
            p, name = book.part(a.id) if a.id != UNSORTED else None, one_line(a.name).replace(' | ', ' / ')
            if a.id == UNSORTED or not re.fullmatch(r'[\w.-]+', a.id):
                raise DecisionsError('a part id is letters, digits, dots and dashes, and not "unsorted"')
            if not p and not name:
                raise DecisionsError(f'there is no part "{a.id}" yet; give it a --name to add it')
            if not p:
                p = {'id': a.id, 'name': name, 'state': 'planned', 'entries': []}
                book.page['parts'].insert(book.page['parts'].index(book.part(UNSORTED)), p)
            p.update(name=name or p['name'], state=a.state or p['state'])
            book.save()
            log(f'{p["id"]} | {p["name"]} | {p["state"]}')
        elif a.action == 'file':
            said = _file(book, a)
            book.save()
            if a.text is not None:
                left = next((m['left'] for m in unlooked(book, _transcript(a)) if _is_message(m, a.entry[5:])), None)
                said += f'. Left of that message: "{one_line(left)[:SHOWN_MAX]}". File it too, or pass it over with `rest`' if left else ''
            log(said)
        else:
            transcript = _transcript(a)
            if a.action == 'chat' and a.first:
                _start_at(path, transcript, a.first)
            left = unlooked(book, transcript)
            if a.action == 'chat' and a.all:
                for m in his_messages(transcript):
                    log(f'chat:{_short(m["id"])} | {_day(m["at"])}\n{m["text"][:SHOWN_MAX]}\n')
            elif a.action == 'chat':
                for m in left:
                    more = len(m['left']) - SHOWN_MAX
                    part = f' | filed in part as {", ".join(m["ids"])}; what is left:' if m['ids'] else ''
                    log(f'chat:{_short(m["id"])} | {_day(m["at"])}{part}\n{m["left"][:SHOWN_MAX]}' + (f'\n… ({more} more characters)' if more > 0 else '') + '\n')
                if not left:
                    log('every chat message of his is filed or looked at')
                else:
                    given = ['--transcript', shlex.quote(a.transcript)] if a.transcript else []
                    log(f'A decision: {_cmd("file", shlex.quote(a.deck), "chat:<id> <part> new", *given)}\n'
                        f'None of the rest: {_cmd("rest", shlex.quote(a.deck), "--through", _short(left[-1]["id"]), *given)}')
                early = _say_left_out(path, transcript, shlex.quote(a.deck))
                if early:
                    log(early)
            else:
                last, sid = _find_message(transcript, a.through.removeprefix('chat:')), _session_of(transcript)
                ids = [m['id'] for m in his_messages(transcript)]
                done = [m['id'] for m in left if ids.index(m['id']) <= ids.index(last['id'])]
                s = read_state(sid)
                looked = s.setdefault('looked', {})
                looked[path] = (looked.get(path) or []) + done
                _write_state(sid, s)
                log(f'{len(done)} marked as looked at; {len(left) - len(done)} left')
    return 0


def main(a):
    try:
        return run(a)
    except (DecisionsError, OSError) as e:
        print(f'refused: {e}', file=sys.stderr)
        return 1
