# scripts/ui-review/deck/helpers.py
"""What the two design helpers leave beside the deck, in `<deck>.helpers.json`: the finished screens a design was matched to
(`references`, by reference-finder.md) and which pictures' words were gone over (`worded`, by wording-editor.md).

Each command prints a one-time code. The build looks for it in the chat's own record, inside a helper that was started with that
brief, so a session that skipped the helper and ran the command itself is told. With no chat record there is nothing to look in."""
import datetime
import glob
import json
import os
import re
import secrets
import shutil
import sys

from . import mistakes
from .grows import _steps
from .shotmark import read_mark
from .spec import banned_in, word_count

FILE = '.helpers.json'
FOLDER = 'references'         # beside the deck: copies of the chosen screens
BRIEFS = {'references': 'reference-finder', 'worded': 'wording-editor'}
FEWEST, MOST, FRESH_DAYS = 3, 5, 7
NAME_WORDS_MAX, TAKE_WORDS_MAX = 6, 12
PRINTED = 'helper evidence '  # the file never holds this phrase, so reading the file is not mistaken for running the command


class HelperError(ValueError):
    pass


# ── the file ─────────────────────────────────────────────────────────────────────────────────────

def _file(deck):
    return os.path.abspath(deck)[:-5] + FILE


def _load(path):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return {}


def _of(spec):
    if '_helpers' not in spec:
        spec['_helpers'] = _load(os.path.join(spec['_base'], spec['_stem'] + FILE))
    return spec['_helpers']


def _save(deck, change):
    from .decisions import _locked   # here: decisions imports designs, which imports this
    path = _file(deck)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with _locked(path):   # two helpers may finish together
        held = _load(path)
        change(held)
        with open(path + '.new', 'w', encoding='utf-8') as f:
            json.dump(held, f, indent=1, ensure_ascii=False)
        os.replace(path + '.new', path)


def _run():
    return {'code': secrets.token_hex(8), 'chat': os.environ.get('CLAUDE_CODE_SESSION_ID') or ''}


def _print(path):
    return {'sha': _sha(path), 'taken': (read_mark(path) or {}).get('taken')}


def _sha(path):
    from .designs import _bytes, _sha as sha
    data = _bytes(path)
    if data is None:
        raise HelperError(f'{path} does not exist')
    return sha(data)[:20]


# ── who ran it ───────────────────────────────────────────────────────────────────────────────────

def _by_helper(run, kind):
    """True when a helper started with this brief ran it, False when none did, None when there is no chat record to tell by."""
    home = os.environ.get('CLAUDE_CONFIG_DIR') or os.path.expanduser('~/.claude')
    chat = run.get('chat') and glob.glob(os.path.join(glob.escape(home), 'projects', '*', glob.escape(run['chat']) + '.jsonl'))
    if not chat:
        return None
    printed, brief = (PRINTED + run['code']).encode(), re.compile(BRIEFS[kind].replace('-', '[- ]'), re.I)
    for path in glob.glob(os.path.join(glob.escape(chat[0][:-6]), 'subagents', '**', '*.jsonl'), recursive=True):
        with open(path, 'rb') as f:
            data = f.read()
        if printed in data and brief.search(_task(data)):
            return True
    return False


def _task(data):
    """The message the helper was started with."""
    for line in data.split(b'\n'):
        if b'"type":"user"' in line or b'"type": "user"' in line:
            try:
                return json.dumps(json.loads(line).get('message', {}).get('content'))
            except (ValueError, AttributeError):
                return ''
    return ''


# ── the two commands ─────────────────────────────────────────────────────────────────────────────

def _screen(info):
    return str(info.get('screen') or '').split('#')[0]


def _when(text):
    try:
        t = datetime.datetime.fromisoformat(str(text).replace('Z', '+00:00'))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=datetime.timezone.utc)


def references(deck, name, screens, new):
    """Checks the chosen screens, copies them beside the deck and records them under `name`."""
    if not FEWEST <= len(screens) <= MOST:
        raise HelperError(f'choose three to five finished screens; this is {len(screens)}')
    seen, now = set(), datetime.datetime.now(datetime.timezone.utc)
    for pic, label, take in screens:
        info = read_mark(pic) or {}
        taken = _when(info.get('taken'))
        if info.get('by') != 'shoot' or not info.get('screen') or not taken:
            raise HelperError(f'{pic} is not a picture of a named screen of the app; take it with `node scripts/shoot/shoot.mjs <screen>`')
        if info.get('crop'):
            raise HelperError(f'{pic} is cut out of a screen; give the whole screen')
        if (now - taken).days >= FRESH_DAYS:
            raise HelperError(f'{pic} was taken {(now - taken).days} days ago; take it again, so it shows the app as it is today')
        if _screen(info) in seen:
            raise HelperError(f'{_screen(info)} is there twice; choose different screens')
        seen.add(_screen(info))
        for text, most, what in ((label, NAME_WORDS_MAX, "the screen's plain name"), (take, TAKE_WORDS_MAX, 'what the new screen takes from it')):
            if not text.strip() or word_count(text) > most or banned_in(text):
                raise HelperError(f'"{text}": Destin reads this. Give {what} in plain words, {most} at most')
    for text in new:
        if not text.strip() or word_count(text) > TAKE_WORDS_MAX or banned_in(text):
            raise HelperError(f'"{text}": Destin reads this. Name the new part in plain words, {TAKE_WORDS_MAX} at most')
    base, run = os.path.dirname(os.path.abspath(deck)), _run()
    os.makedirs(os.path.join(base, FOLDER), exist_ok=True)
    kept = []
    for pic, label, take in screens:
        to = f'{FOLDER}/{_sha(pic)}.png'
        if os.path.abspath(pic) != os.path.join(base, to):
            shutil.copyfile(pic, os.path.join(base, to))
        kept.append({'picture': to, 'label': label, 'take': take, **_print(pic)})
    _save(deck, lambda held: held.setdefault('references', {}).update({name: {**run, 'screens': kept, 'new': new}}))
    return run


def worded(deck, pictures, changes):
    """Records that the words in exactly these pictures were gone over."""
    read, run = [{'picture': os.path.basename(p), **_print(p)} for p in pictures], _run()
    _save(deck, lambda held: held.setdefault('worded', []).append({**run, 'pictures': read, 'changes': changes}))
    return run


def add_parsers(sub):
    r = sub.add_parser('references', help='for the reference finder: record the finished screens a new design is matched to')
    r.add_argument('deck', help="the feature's growing deck, <feature>.json; it need not exist yet")
    r.add_argument('--for', dest='name', required=True, help='the design they are for; its card says "matched": "<this name>"')
    r.add_argument('--screen', nargs=3, action='append', default=[], metavar=('PICTURE', 'NAME', 'TAKES'), help=f'a picture from shoot, its plain name (at most {NAME_WORDS_MAX} words), and what the design takes from it (at most {TAKE_WORDS_MAX} words); 3 to 5 times. Two pictures of one screen are refused')
    g = r.add_mutually_exclusive_group(required=True)
    g.add_argument('--new', action='append', default=[], help=f'a part the app does not have yet (at most {TAKE_WORDS_MAX} words), once for each')
    g.add_argument('--nothing-new', action='store_true')
    w = sub.add_parser('worded', help='for the wording editor: record which pictures you read, as they are now')
    w.add_argument('deck', help="the feature's growing deck, <feature>.json; it need not exist yet")
    w.add_argument('pictures', nargs='+')
    w.add_argument('--change', action='append', default=[], metavar='"BEFORE → AFTER"')
    w.add_argument('--no-changes', action='store_true')


def main(a):
    try:
        if not a.deck.endswith('.json'):
            raise HelperError(f'{a.deck}: give the deck itself, <feature>.json')
        if a.cmd == 'worded' and bool(a.change) == a.no_changes:
            raise HelperError('say what you changed (--change "before → after", once each) or --no-changes')
        run = references(a.deck, a.name, a.screen, a.new) if a.cmd == 'references' else worded(a.deck, a.pictures, a.change)
    except (ValueError, OSError) as e:
        print(str(e), file=sys.stderr)
        return 1
    print(f'recorded in {_file(a.deck)}\n{PRINTED}{run["code"]}')
    return 0


# ── what the build asks ──────────────────────────────────────────────────────────────────────────

def _shown(spec):
    """{file: its card} of every picture of proposed or finished work still open to him."""
    from .designs import _drawn_apart
    out = {}
    for where, pic in mistakes._claimed(spec, _drawn_apart):
        if os.path.isfile(os.path.join(spec['_base'], pic)):   # a missing one is refused with the row that names it
            out.setdefault(pic, where)
    return out


def _start(kind, what):
    return f'Start a fresh helper on scripts/ui-review/{BRIEFS[kind]}.md{what}; doing it yourself does not count'


def _reference_problems(spec, info, shown):
    from .designs import _about_the_app, _covers, _stages, is_design
    errs, stages, sets, used, open_steps = [], _stages(spec), _of(spec).get('references') or {}, [], [st for st in _steps(spec) if not info[st['id']]['answered']]
    for st in open_steps:
        name = st.get('matched')
        if name is None:
            if is_design(st, stages[st['id']]) and not _covers(st) and _about_the_app(spec, st):
                errs.append(f'{st["id"]}: a new design shows him the finished screens it was matched to. {_start("references", "")}, then say "matched": "<the name it recorded them under>"')
            continue
        used.append(st['id'])
        if not isinstance(name, str) or name not in sets:
            errs.append(f'{st["id"]}: matched: no screens were chosen for "{name}". {_start("references", "")}')
            continue
        mine = [m for p in shown for m in [read_mark(os.path.join(spec['_base'], p))] if m]
        for s in sets[name]['screens']:
            path = os.path.join(spec['_base'], s['picture'])
            if not os.path.isfile(path) or _sha(path) != s['sha']:
                errs.append(f'{st["id"]}: {s["picture"]} ("{s["label"]}") is missing or was changed after it was chosen; have the reference finder record it again')
                continue
            ref = read_mark(path) or {}
            same = [_when(m.get('taken')) for m in mine if m.get('screen') and _screen(m) == _screen(ref)]
            if same and not all(t and _when(ref['taken']) < t for t in same):
                errs.append(f'{st["id"]}: "{s["label"]}" shows the design itself, not a finished screen: it is the same screen, taken after the design was made. Choose another')
    if spec.get('hands_off') and not used and any(read_mark(os.path.join(spec['_base'], p)) for p in shown):
        errs.append(f'he has not seen this design before, so the deck shows the finished screens it was matched to. {_start("references", "")}, then say '
                    f'"matched": "<the name it recorded them under>" on the card or list that shows the new screen')
    return errs, [sets[st['matched']] for st in open_steps if isinstance(st.get('matched'), str) and st['matched'] in sets]


def _wording_problems(spec, shown):
    runs, missing, used = _of(spec).get('worded') or [], {}, []
    for pic, where in shown.items():
        path = os.path.join(spec['_base'], pic)
        sha, taken = _sha(path), (read_mark(path) or {}).get('taken')
        # A crop keeps the moment its screen was photographed, so it holds no words the helper did not read.
        by = [r for r in runs if any(p['sha'] == sha or taken and p['taken'] == taken for p in r['pictures'])]
        if by:
            used.append(by)
        else:
            missing.setdefault(where, []).append(pic)
    if not missing:
        return [], used
    return ['nobody has gone over the words in these pictures as they are now: ' + '; '.join(f'{w}: {", ".join(p)}' for w, p in missing.items())
            + f'. {_start("worded", ", with these pictures")}. A screen changed since is read again'], used


def problems(spec, info):
    """(refusals, warnings): each open design shows its reference screens, and every picture's words were gone over by a helper."""
    shown, told = _shown(spec), {}
    errs, sets = _reference_problems(spec, info, shown)
    more, read = _wording_problems(spec, shown)
    who = lambda run, kind: told.setdefault(run['code'], _by_helper(run, kind))   # noqa: E731
    for kind, groups in (('references', [[s] for s in sets]), ('worded', read)):
        answers = [[who(r, kind) for r in g] for g in groups]
        if any(True not in a and None not in a for a in answers):
            what = 'the reference screens were recorded' if kind == 'references' else 'the words were marked as gone over'
            errs.append(f'{what}, but no separate helper started with {BRIEFS[kind]}.md did it. {_start(kind, "")}, and name that file in its task')
    unsure = any(v is None for v in told.values())
    return errs + more, ['it cannot be shown that separate helpers chose the reference screens and went over the words: there is no chat record here'] if unsure else []


def drawn(spec, st):
    """What the page draws on a card with `matched`: {'new': [...], 'screens': [{picture, label}]}, or None."""
    kept = (_of(spec).get('references') or {}).get(st.get('matched')) if isinstance(st.get('matched'), str) else None
    if not kept:
        return None
    new = [*kept['new'], *(n for x in [st, *(st.get('options') or [])] for n in (x.get('reuse') or {}).get('new') or [])]
    return {'new': list(dict.fromkeys(new)), 'screens': [{'picture': s['picture'], 'label': f'{s["label"]}: {s["take"]}'} for s in kept['screens']]}
