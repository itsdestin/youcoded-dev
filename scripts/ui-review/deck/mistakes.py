# scripts/ui-review/deck/mistakes.py
"""Simple screen mistakes in a deck's pictures. `scripts/shoot/screen-mistakes.mjs` finds them while the picture is taken and writes
them into its label (scripts/shoot/README.md, "Screen mistakes"); here a picture of proposed or finished work that has one does not build.

A mistake the app already had is told, not refused, on one kind of proof: a picture of the same screen, taken by `app-before` from the
app's code as it was where this branch left master."""
import collections
import glob
import os
import re
import shutil
import subprocess
import tempfile

from .boxes import image_size
from .grows import _steps
from .shotmark import _with_mark, read_mark
from .spec import SpecError, _not_the_app, _settled

TYPED = 'He reworded “'      # on the decisions page: words he typed over the app's own (screen-mistakes.mjs `rewordings`)
BEFORE_DIR = 'app-before'   # beside the spec: the pictures `app_before` took
CACHE = os.path.expanduser('~/.cache/youcoded-app-before')
SHOOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'shoot', 'shoot.mjs')
SCALE = 1.5                 # shoot's own size for review pictures (scripts/shoot/shoot.mjs)
EDGE = 6


def _pictures(spec):
    """(where, file) of every picture of proposed or finished work, on cards still open to him. In a pick between pictures every option
    counts, whatever it says it shows. A picture without the app's own label is skipped only where the deck says it is not of the app."""
    from .designs import _drawn_apart
    foreign = lambda p: _not_the_app(spec) and read_mark(os.path.join(spec['_base'], p)) is None   # noqa: E731
    yield from (x for x in _claimed(spec, _drawn_apart) if not foreign(x[1]))


def _claimed(spec, drawn_apart):
    for st in _steps(spec):
        if _settled(spec, st['id']) or st.get('answered') and not st.get('reopened'):
            continue
        apart = drawn_apart(st)
        for where, x in [(st['id'], st)] + [(f'{st["id"]}/{o.get("id")}', o) for k in ('options', 'calls') for o in st.get(k) or [] if isinstance(o, dict)]:
            if x.get('dropped'):
                continue
            # A row's picture beside a "before" is the finished one unless it says otherwise.
            shown = [(x.get('picture'), x.get('shows') or ('built' if x.get('before') else None))] + [(s.get('picture'), s.get('shows')) for s in x.get('screens') or [] if isinstance(s, dict)]
            yield from ((where, p) for p, shows in shown if p and (shows in ('proposed', 'built') or apart and x is not st) and not p.lower().endswith(('.webm', '.mp4')))
            done = x.get('finished')
            yield from ((where, p) for p in (done.values() if isinstance(done, dict) else [done]) if isinstance(p, str))


def _boxes(m):
    """Where the mistake itself is. A scrolling area is reported whole; what is wrong is the edges its sentence names."""
    x, y, w, h = m['at']
    named = re.search(r'at its (.+?) edge', m['say']) if m['kind'] == 'cutoff' else None
    strips = {'top': [x, y, w, EDGE], 'bottom': [x, y + h - EDGE, w, EDGE], 'left': [x, y, EDGE, h], 'right': [x + w - EDGE, y, EDGE, h]}
    return [strips[n] for n in named[1].split(' and ') if n in strips] if named else [[x, y, w, h]]


def found_in(info):
    """The mistakes a person sees in the picture with this label, or None when it was never checked."""
    checks = (info or {}).get('checks')
    if not isinstance(checks, dict) or checks.get('failed') or not isinstance(checks.get('mistakes'), list):
        return None
    crop = info.get('crop')
    inside = lambda b: not crop or (min(b[0] + b[2], crop[0] + crop[2]) > max(b[0], crop[0]) and min(b[1] + b[3], crop[1] + crop[3]) > max(b[1], crop[1]))   # noqa: E731
    return [m for m in checks['mistakes'] if any(map(inside, _boxes(m)))]


def _same_screen(info):
    return (info.get('screen') or '').split('#')[0], info.get('theme')


def _git(app, *a):
    return subprocess.run(['git', '-C', app, *a], capture_output=True, text=True)


def left_master(app):
    """The commit this branch left master at: the app without the feature."""
    r = _git(app, 'merge-base', 'HEAD', 'origin/master')
    if r.returncode:
        raise SpecError(f'could not find where this branch left master in {app}: {r.stderr.strip()[:200]}')
    return r.stdout.strip()


def _already_there(spec):
    """{(screen, theme): (commit, Counter of (kind, say))} from the pictures `app_before` took of the app without the feature."""
    from .designs import app_folder
    out, files = {}, glob.glob(os.path.join(glob.escape(spec['_base']), BEFORE_DIR, '*.png'))
    app = app_folder(spec) if files else None
    base = left_master(app) if app else None
    for f in sorted(files) if app else []:
        info = read_mark(f) or {}
        sha, found = str(info.get('app') or ''), found_in(info)
        if found is None or not re.fullmatch(r'[0-9a-f]{40}', sha) or _git(app, 'merge-base', '--is-ancestor', sha, base).returncode:
            continue
        seen = collections.Counter((m['kind'], m['say']) for m in found)
        key = _same_screen(info)
        out[key] = (sha, out[key][1] | seen if key in out else seen)
    return out


def _sorted_out(spec):
    """(where, file, label, new mistakes, mistakes the app already had, its commit) per picture; new is None when it was never checked."""
    old, done = _already_there(spec), set()
    for where, pic in _pictures(spec):
        if pic in done:
            continue
        done.add(pic)
        info = read_mark(os.path.join(spec['_base'], pic)) or {}
        found = found_in(info)
        if found is None:
            yield where, pic, info, None, [], None
            continue
        sha, had = old.get(_same_screen(info), (None, collections.Counter()))
        had, new, known = collections.Counter(had), [], []
        for m in found:
            # His own wording is a request, so the app having had the old words is what the feature was to change.
            if m['kind'] != 'words' and had[(m['kind'], m['say'])]:
                had[(m['kind'], m['say'])] -= 1
                known.append(m)
            else:
                new.append(m)
        yield where, pic, info, new, known, sha


def problems(spec):
    """(refusals, warnings) for the pictures of proposed or finished work in this deck."""
    from .decisions import _read, page_path   # here: decisions imports grows, which spec imports late
    errs, told = [], {}
    page = page_path(spec)
    typed = page if page and TYPED in _read(page) else None
    try:
        for where, pic, info, new, known, sha in _sorted_out(spec):
            if new is None:
                why = (info.get('checks') or {}).get('failed') if isinstance(info.get('checks'), dict) else None
                errs.append(f'{where}: {pic} was not checked for simple screen mistakes{f" ({why})" if why else ""}. Take it again with `shoot` or `explore`')
            elif typed and 'words' not in (info['checks'].get('ran') or []):
                errs.append(f'{where}: {pic} was not checked against the words he typed himself ({typed}). Take it again with `--decisions {typed}`')
            if new:
                errs.append(f'{where}: {pic} shows {"a mistake" if len(new) == 1 else f"{len(new)} mistakes"}: {"; ".join(m["say"] for m in new)}. Fix the screen and take the picture again. '
                            f'If the screen is right, the check is wrong: correct it in scripts/shoot/screen-mistakes.mjs, with the case in its tests. '
                            f'If the app had it before this work: `review-cards.py app-before <this deck>`')
            for m in known:
                told[(info.get('screen'), m['say'])] = f'{pic} ({info.get("screen")}): the app already had this mistake before this work ({sha[:9]}), so it does not stop the deck. File it as a card: {m["say"]}'
    except SpecError as e:
        errs.append(str(e))
    return errs, list(told.values())


# ── proof: the same screen, from the app without the feature ─────────────────────────────────────

def shoot(cmd, **kw):
    return subprocess.run(cmd, capture_output=True, text=True, **kw)


def app_before(spec, log=print):
    """Photographs, from the code this branch started from, every screen whose picture has a mistake, and keeps them beside the deck."""
    from .designs import app_folder
    want = {}
    for where, pic, info, new, _known, _sha in _sorted_out(spec):
        if not [m for m in new or [] if m['kind'] != 'words']:
            continue
        if not info.get('screen'):
            log(f'{where}: {pic} was taken by clicking through the app, so it names no screen to photograph; take it with `shoot` to compare it')
            continue
        width = (info.get('full') or image_size(os.path.join(spec['_base'], pic)))[0]
        want[(info['screen'], info.get('theme'), round(width / SCALE))] = pic
    if not want:
        log('no picture here has a mistake to look for in the app before this work')
        return 0
    app = app_folder(spec)
    if not app:
        raise SpecError('the app this deck is about was not found; name its worktree in "live": {"worktree": "<name>"}')
    sha = left_master(app)
    os.makedirs(CACHE, exist_ok=True)
    copy, keep, missed = tempfile.mkdtemp(prefix=sha[:9] + '-', dir=CACHE), os.path.join(spec['_base'], BEFORE_DIR), 0
    try:
        tar = subprocess.run(['git', '-C', app, 'archive', '-o', os.path.join(copy, 'app.tar'), sha, 'desktop'], capture_output=True, text=True)
        if tar.returncode or subprocess.run(['tar', '-xf', 'app.tar'], cwd=copy).returncode:
            raise SpecError(f'could not copy the app as it was at {sha[:9]}: {tar.stderr.strip()[:200]}')
        os.remove(os.path.join(copy, 'app.tar'))
        parts = os.path.join(app, 'desktop', 'node_modules')
        if os.path.isdir(parts):   # hard links, as every worktree here gets them; never a symlink
            subprocess.run(['cp', '-al', parts, os.path.join(copy, 'desktop', 'node_modules')], check=True)
        os.makedirs(keep, exist_ok=True)
        for n, ((screen, theme, width), pic) in enumerate(want.items()):
            for name in dict.fromkeys((screen, screen.split('#')[0])):   # a state this feature added is not in the older app
                out = os.path.join(copy, f'pictures-{n}-{"state" if "#" in name else "screen"}')
                r = shoot(['node', SHOOT, name, '--worktree', copy, '--themes', theme or 'light', '--width', str(width), '--out', out])
                got = glob.glob(os.path.join(glob.escape(out), '**', f'{theme or "light"}.png'), recursive=True)
                if got:
                    break
            if not got:
                missed += 1
                log(f'{screen}: could not be photographed in the app before this work, so nothing shows the mistake in {pic} was there: {(r.stderr or r.stdout).strip()[-300:]}')
                continue
            to = os.path.join(keep, re.sub(r'[^\w-]+', '-', f'{name}--{theme}-{width}') + '.png')
            relabel(got[0], to, {'app': sha})
            log(f'{name} ({theme}): {len(found_in(read_mark(to)) or [])} mistake(s) in the app before this work → {to}')
    finally:
        shutil.rmtree(copy, ignore_errors=True)
    return 1 if missed else 0


def relabel(src, dst, more):
    """Copies a labelled picture with `more` added to its label."""
    with open(src, 'rb') as f:
        data = f.read()
    info, head = read_mark(src), 8 + 4 + 4 + 13 + 4
    if info is None:
        raise SpecError(f'{src} carries no label from shoot')
    size = 12 + int.from_bytes(data[head:head + 4], 'big')   # the label is the first piece after the header
    with open(dst, 'wb') as f:
        f.write(_with_mark(data[:head] + data[head + size:], {**info, **more}))
