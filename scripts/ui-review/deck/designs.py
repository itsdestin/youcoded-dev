# scripts/ui-review/deck/designs.py
"""What a feature's growing deck must show Destin about its goal, its rows and its designs, and what must be true
before a design counts as approved or finished. `check` runs when a page is built, `finish_problems` in the done gate.

The refusals apply only to decks started under these rules (`started_new`), so a deck already in progress keeps building."""
import glob
import json
import os
import re
import subprocess

from . import mistakes
from .boxes import diff_regions, image_size
from .choices import fold_choices
from .grows import STAGES, STAGE_NAMES, _steps, earlier_rounds, is_grows, real, step_info
from .spec import SpecError, banned_in, is_page, load_spec, picture_problem, tickable, word_count

WAY = 2                  # the build stamp of a deck held to these rules
STATES = {'loading': 'Loading', 'empty': 'Empty', 'error': 'Something went wrong', 'offline': 'Offline', 'phone': 'On a phone'}
PART_STATES = ('planned', 'current', 'built')
# Lists that record his request or what was done. Every other list he ticks holds things a person will meet in the app.
RECORD_LISTS = ('asked-for', 'changed-while-building', 'found-in-review')
WHY_WORDS_MAX, LABEL_WORDS_MAX = 40, 6
CODE = [f'*.{x}' for x in ('ts', 'tsx', 'js', 'jsx', 'mjs', 'cjs', 'css', 'html', 'json', 'kt', 'java', 'xml')]
BUILT_RE = re.compile(r'"built":\s*(\{[^{}]*\})')


# ── which decks are held to the rules ────────────────────────────────────────────────────────────

def _read(path):
    try:
        with open(path, encoding='utf-8') as f:
            return f.read()
    except OSError:
        return ''


def started_new(spec):
    """False when this deck was ever built without these rules: its page or a saved answers file carries a build stamp
    with no `way`. Read from the files, never from a field in the spec, so nobody can forget or skip it."""
    if '_new_way' not in spec:
        base, stem = spec.get('_base') or '.', spec.get('_stem') or ''
        stamps = [json.loads(m) for m in BUILT_RE.findall(_read(os.path.join(base, spec.get('out') or stem + '.html')))[:1]]
        if not stamps:
            for path in glob.glob(os.path.join(glob.escape(base), glob.escape(stem) + '.answers*.json')):
                try:
                    stamps.append(json.loads(_read(path)).get('built') or {})
                except (ValueError, AttributeError):
                    stamps.append({})
        spec['_new_way'] = is_grows(spec) and all(s.get('way') == WAY for s in stamps)
    return spec['_new_way']


# ── the goal and the parts, above the page he lands on ───────────────────────────────────────────

def overview(spec):
    """{'goal', 'done', 'now', 'next'}: from decisions.md when the feature has one, else from the deck's own `goal` and `parts`."""
    from . import decisions   # here: decisions imports grows, which spec imports late
    path = decisions.page_path(spec) if is_grows(spec) and spec.get('_base') else None
    if path:
        page = decisions.parse_page(decisions._read(path))
        goal, parts = page['goal'], [p for p in page['parts'] if p['id'] not in (decisions.UNSORTED, decisions.EVERYWHERE)]
    else:
        goal, parts = spec.get('goal'), [p for p in spec.get('parts') or [] if isinstance(p, dict)]
    if not goal:
        return None
    by = lambda state: [p.get('name') for p in parts if p.get('state') == state]   # noqa: E731
    return {'goal': goal, 'done': by('built'), 'now': by('current'), 'next': by('planned')}


def _overview_problems(spec, new):
    from . import decisions
    typed = [k for k in ('goal', 'parts') if k in spec]
    if decisions.page_path(spec):
        return [f'{" and ".join(typed)}: this feature has a decisions page, and the deck reads its goal and parts from there; take them out of the deck'] if typed else []
    if not typed and not new:
        return []
    errs, parts = [], spec.get('parts')
    if not isinstance(spec.get('goal'), str) or not spec['goal'].strip():
        errs.append('goal: the deck opens with what he wants from this feature, in one plain sentence. Add "goal", or start its decisions page '
                    '(`review-cards.py decisions start`), which the deck then reads')
    if not isinstance(parts, list) or not parts or not all(isinstance(p, dict) and isinstance(p.get('name'), str) and p['name'].strip() and p.get('state') in PART_STATES for p in parts):
        errs.append(f'parts: under the goal the deck lists the pieces of the work: [{{"name": "<plain name>", "state": "{" | ".join(PART_STATES)}"}}, ...]')
    return errs


# ── pictures shown together ──────────────────────────────────────────────────────────────────────

def _screens(x):
    return [s for s in x.get('screens') or [] if isinstance(s, dict)] if isinstance(x.get('screens'), list) else []


def label_of(s):
    return s.get('label') or STATES.get(s.get('state')) or ''


def _places(spec):
    """(where, holder) for everything that can carry pictures."""
    for st in _steps(spec):
        yield st['id'], st
        for k in ('options', 'calls'):
            for x in st.get(k) or []:
                if isinstance(x, dict):
                    yield f'{st["id"]}/{x.get("id")}', x


def _screen_problems(spec):
    errs = []
    for where, x in _places(spec):
        if 'screens' not in x:
            if 'in_order' in x:
                errs.append(f'{where}: in_order numbers a list of "screens"; add them or drop it')
            continue
        if not isinstance(x['screens'], list) or len(_screens(x)) != len(x['screens']) or not x['screens']:
            errs.append(f'{where}: screens is a list of {{"picture", "label", "shows"}}: pictures shown side by side')
            continue
        if x.get('in_order') not in (None, True):
            errs.append(f'{where}: in_order is true (the screens are steps, numbered) or left out')
        seen = set()
        for n, s in enumerate(x['screens'], 1):
            at = f'{where}/screen {n}'
            why = picture_problem(spec, where.split('/')[0], s.get('picture'))
            if why:
                errs.append(f'{at}: {why}')
            if s.get('shows') not in ('today', 'proposed', 'built'):
                errs.append(f'{at}: shows is "today", "proposed" or "built"')
            if s.get('state') is not None and s['state'] not in STATES:
                errs.append(f'{at}: state is one of {", ".join(STATES)}')
            lab = label_of(s)
            if not isinstance(lab, str) or not lab.strip() or word_count(lab) > LABEL_WORDS_MAX or banned_in(lab):
                errs.append(f'{at}: label says what this screen is, in plain words ({LABEL_WORDS_MAX} at most)')
            elif lab in seen:
                errs.append(f'{at}: two screens here are called "{lab}"')
            seen.add(lab)
    return errs


# ── every row: when a person meets it, and what is different ─────────────────────────────────────

def _row_problems(spec, info):
    errs = []
    for st in _steps(spec):
        if not tickable(st) or st.get('list') in RECORD_LISTS or info[st['id']]['answered']:
            continue
        for c in st['calls']:
            if c.get('dropped') or c.get('none_made') or c.get('approved_before') or (c.get('when') and c.get('then')):
                continue
            errs.append(f'{st["id"]}/{c.get("id")}: say when a person runs into this ("when": "When you open a chat on your phone") and what changes for them '
                        f'("then": "The list fills the screen."), in place of "why". A reason goes in "more". If nobody ever runs into it, it is not his to change: '
                        f'put it in a "context": true list')
    return errs


# ── designs: seen in every state, one version left in the app, compared with what was built ──────

def _proposed(x):
    return any(p.get('picture') and p.get('shows') == 'proposed' for p in [x, *_screens(x)])


def is_design(st):
    """A card showing him something not built yet. Rows are small choices and are not one."""
    return not st.get('calls') and any(map(_proposed, [st] + [o for o in st.get('options') or [] if isinstance(o, dict)]))


def _drawn_apart(st):
    return sum(_proposed(o) for o in st.get('options') or [] if isinstance(o, dict)) > 1


def _covers(st):
    s = st.get('states_of')
    return s if isinstance(s, list) else [s] if s else []


def _v(info, sid):
    return ((info[sid].get('_last') or {}).get('_a') or {}).get('v')


def _missing_states(st):
    shown = {s.get('state') for s in _screens(st)} | set(st.get('cannot') or {})
    return [k for k in STATES if k not in shown]


def _states_shape(spec):
    errs, steps = [], {st['id']: st for st in _steps(spec)}
    for sid, st in steps.items():
        cannot = st.get('cannot')
        if cannot is not None:
            if not isinstance(cannot, dict) or not all(k in STATES and isinstance(v, str) and word_count(v) >= 3 and word_count(v) <= WHY_WORDS_MAX and not banned_in(v) for k, v in cannot.items()):
                errs.append(f'{sid}: cannot is {{"<{" | ".join(STATES)}>": "<why this screen can never be in that state>"}}, a plain reason each')
            else:
                errs += [f'{sid}: "{k}" is both shown and said to be impossible' for k in cannot if any(s.get('state') == k for s in _screens(st))]
        if 'states_of' not in st:
            continue
        for other in _covers(st):
            if other not in steps or other == sid:
                errs.append(f'{sid}: states_of names the design these screens belong to; "{other}" is not another card in this deck')
        if _missing_states(st):
            errs.append(f'{sid}: he approves a design after seeing every version of it. Missing: {", ".join(_missing_states(st))}. Add each to "screens" with its "state", '
                        f'or say in "cannot" why it can never happen')
        if not any(s.get('state') is None for s in _screens(st)) and not st.get('picture'):
            errs.append(f'{sid}: also show the screen as it normally looks: one of its "screens" with a "label" and no "state"')
    return errs


def _designs(spec, info):
    """[(card, stage of its page, the card that shows its states or None)] for every design he answered and did not turn down."""
    out, stage, steps = [], None, _steps(spec)
    for st in spec['steps']:
        if is_page(st):
            stage = st.get('stage')
        elif is_design(st) and info[st['id']]['answered'] and _v(info, st['id']) != 'no':
            by = next((s for s in steps if st['id'] in _covers(s) and info[s['id']]['answered'] and _v(info, s['id']) in ('yes', 'pick', 'picks', None)), None)
            out.append((st, stage, by or (st if not _missing_states(st) else None)))
    return out


def _state_problems(spec, info, done=False):
    """Refusals for designs whose stage is over; plain warnings while it still runs."""
    errs, warns, cur = [], [], STAGES.index(spec['stage'])
    for st, stage, by in _designs(spec, info):
        if by:
            continue
        line = (f'{st["id"]}: "{st.get("headline")}" is not approved yet: he has not seen and said yes to it as it looks {", ".join(_missing_states(st))}. '
                f'Show them on one card with "states_of": "{st["id"]}"')
        if done or stage in STAGES and STAGES.index(stage) < cur:
            errs.append(line)
        elif not any(st['id'] in _covers(s) and not info[s['id']]['answered'] for s in _steps(spec)):   # its states are in front of him now
            warns.append(line)
    return errs, warns


# Destin: "When you choose between designs, the others are removed from the app straight away." Nothing marks a design as a
# spare in the app: sessions switch between them with an address-bar word of their own invention. So the pick names those words;
# the build proves each is in the app while he chooses, and nothing passes later while one is still there.

def app_folder(spec):
    from .serve import resolve_worktree
    name = (spec.get('live') or {}).get('worktree')
    if name:
        return resolve_worktree(name)
    d = os.path.abspath(spec.get('_base') or '.')
    while not os.path.isdir(os.path.join(d, 'youcoded', 'desktop')):
        if os.path.dirname(d) == d:
            return None
        d = os.path.dirname(d)
    return os.path.join(d, 'youcoded')


def _files_with(app, name, commit=None):
    """Files of the app's code holding `name` as a whole word. Raises SpecError when the search itself fails."""
    r = subprocess.run(['git', '-C', app, 'grep', '-lwF', *([] if commit else ['--untracked']), '-e', name, *([commit] if commit else []), '--', *CODE],
                       capture_output=True, text=True)
    if r.returncode not in (0, 1):
        raise SpecError(f'could not search the app in {app}: {r.stderr.strip()[:200]}')
    return r.stdout.split('\n')[:-1]


def _names(st):
    n = st.get('in_app')
    return [n] if isinstance(n, str) else [x for x in n or [] if isinstance(x, str)] if isinstance(n, list) else []


def _seen_steps(spec):
    """Every card he was ever shown in this deck, oldest first, then the cards as they are now."""
    from .gate import as_he_saw_it
    path = os.path.join(spec['_base'], spec['_stem'] + '.json')
    for r in earlier_rounds(spec):
        old = as_he_saw_it(path, r.get('built'))[0]
        if isinstance(old, dict) and isinstance(old.get('steps'), list):
            yield from ((st, real(r['answers'].get(st.get('id')))) for st in _steps(fold_choices(old)))
    yield from ((st, False) for st in _steps(spec))


def _leftover_problems(spec, info, done=False):
    errs, warns, open_names, asked, stage_of, stage = [], [], set(), {}, {}, None
    for st in spec['steps']:
        if is_page(st):
            stage = st.get('stage')
            continue
        stage_of[st['id']] = stage
    app = None
    now = {st['id']: st for st in _steps(spec)}

    def search(name, commit=None):
        nonlocal app
        app = app or app_folder(spec)
        if not app:
            raise SpecError('the app this deck is about was not found, so what is left in it cannot be checked; name its worktree in "live": {"worktree": "<name>"}')
        return _files_with(app, name, commit)

    try:
        for st in now.values():
            if info[st['id']]['answered'] or not _drawn_apart(st) or spec.get('not_the_app'):
                continue
            names = _names(st)
            if not names or any(not re.fullmatch(r'[\w-]{4,}', n) for n in names):
                errs.append(f'{st["id"]}: in_app names what keeps these designs side by side in the app: the word that switches between them, and any piece of the app only one of them '
                            f'uses, e.g. "in_app": ["contextDesign", "ContextRowsDesign"]. The deck cannot move on until none of them is left')
                continue
            open_names.update(names)
            base = subprocess.run(['git', '-C', app_folder(spec) or '.', 'merge-base', 'HEAD', 'origin/master'], capture_output=True, text=True).stdout.strip()
            for n in names:
                if not search(n):
                    errs.append(f'{st["id"]}: in_app names "{n}", which is nowhere in the app ({app}), so nobody could tell when the designs are gone. Name what is really there')
                elif base and search(n, base):
                    errs.append(f'{st["id"]}: in_app names "{n}", which the app already used before these designs, so it will never be gone. Give the switch a name of its own')
        for st, answered in _seen_steps(spec):
            for n in _names(st):
                asked[n] = st
            if answered and _drawn_apart(st) and st['id'] not in now:
                errs.append(f'{st["id"]}: keep the card "{st.get("headline")}" and its pictures in the deck; that is how he can ask for one of the other designs back')
        for n, st in asked.items():
            if n in open_names:
                continue
            files = search(n)
            if not files:
                continue
            line = (f'{st["id"]}: designs he did not pick are still in the app: "{n}" is in {", ".join(files[:3])}{" and more" if len(files) > 3 else ""}. '
                    f'Remove them, so the one he picked is the only way it works')
            over = STAGES.index(stage_of.get(st['id']) or 'design') < STAGES.index(spec['stage'])
            (errs if done or over else warns).append(line)
    except SpecError as e:
        errs.append(str(e))
    return list(dict.fromkeys(errs)), warns


# ── the finished screen beside the one he approved ───────────────────────────────────────────────

def _approved_pictures(st, info):
    """[(label, file)] he said yes to on this card; the label is '' when there is only one."""
    a = (info[st['id']].get('_last') or {}).get('_a') or {}
    ids = [a.get('pick')] if a.get('v') == 'pick' else a.get('picks') or []
    chosen = [o for o in st.get('options') or [] if o.get('id') in ids]
    out = []
    for x in chosen or [st]:
        pics = ([(x.get('caption') or 'The screen', x['picture'])] if x.get('picture') else []) + [(label_of(s), s.get('picture')) for s in _screens(x)]
        out += [(f'{x["label"]}: {lab}' if len(chosen) > 1 else lab, p) for lab, p in pics]
    return out if len(out) != 1 else [('', out[0][1])]


def compare(spec, c):
    """What the page draws for a row with `approved`: [{label, approved, finished, boxes, why}]. `boxes` is None when the two were not compared,
    and `why` then says so; an empty list is only ever a comparison that ran and found nothing."""
    key = (c.get('approved'), json.dumps(c.get('finished'), sort_keys=True))
    seen = spec.setdefault('_compared', {})
    if key not in seen:
        st, info = next((s for s in _steps(spec) if s['id'] == c['approved']), None), step_info(spec)
        given = c.get('finished') if isinstance(c.get('finished'), dict) else {'': c.get('finished')}
        out = []
        for lab, was in _approved_pictures(st, info) if st else []:
            now, pair = given.get(lab), {'label': lab, 'approved': was, 'finished': given.get(lab), 'boxes': None}
            a, b = (os.path.join(spec['_base'], p or '') for p in (was, now))
            if not now or not os.path.isfile(a) or not os.path.isfile(b):
                pair['why'] = 'one of the two pictures is missing'
            elif os.path.realpath(a) == os.path.realpath(b):
                pair['why'] = 'the approved picture was given as the finished one'
            else:
                try:
                    if image_size(a)[0] != image_size(b)[0]:
                        pair['why'] = 'the two pictures were taken at different widths'
                    else:
                        pair['boxes'] = diff_regions(a, b)
                except (OSError, ValueError, subprocess.CalledProcessError) as e:
                    pair['why'] = f'the comparison failed ({type(e).__name__})'
            out.append(pair)
        seen[key] = out
    return seen[key]


def _compare_problems(spec, info, done=False):
    errs, rows = [], [(st['id'], c) for st in _steps(spec) for c in st.get('calls') or [] if isinstance(c, dict) and c.get('approved')]
    ids = {st['id'] for st in _steps(spec)}
    for sid, c in rows:
        at = f'{sid}/{c.get("id")}'
        if c['approved'] not in ids:
            errs.append(f'{at}: approved names the design card this screen was built from; "{c["approved"]}" is not in this deck')
            continue
        if c.get('dropped'):
            continue
        for lab, p in (c['finished'].items() if isinstance(c.get('finished'), dict) else [('', c.get('finished'))]):
            why = picture_problem(spec, sid, p)
            if why:
                errs.append(f'{at}: finished{f" ({lab})" if lab else ""}: {why}')
        pairs = compare(spec, c)
        extra = set(c['finished']) - {p['label'] for p in pairs} if isinstance(c.get('finished'), dict) else set()
        if not pairs or extra:
            errs.append(f'{at}: the approved pictures on {c["approved"]} are {", ".join(repr(p["label"]) for p in pairs) or "none"}' + (f'; {", ".join(map(repr, sorted(extra)))} is not one' if extra else ''))
        not_run = [p for p in pairs if p['boxes'] is None]
        if not_run and not c.get('not_compared'):
            errs.append(f'{at}: not compared with what he approved: ' + '; '.join(f'{p["label"] or "the screen"}: {p["why"]}' for p in not_run)
                        + '. Take the picture again the same way as the approved one ("finished": "<file>", or {"<label>": "<file>"} for several), or say in "not_compared" why it cannot be')
        n = sum(len(p['boxes'] or []) for p in pairs)
        if n and not c.get('differs'):
            errs.append(f'{at}: {n} place{"s" if n > 1 else ""} differ{"" if n > 1 else "s"} from the picture he approved ({", ".join(p["label"] or "the screen" for p in pairs if p["boxes"])}). '
                        f'Fix the screen and take it again, or say in "differs" what each one is')
        if c.get('differs') and not n:
            errs.append(f'{at}: differs says something changed, but the pictures show no difference; drop it')
        for k in ('differs', 'not_compared'):
            if c.get(k) is not None and (not isinstance(c[k], str) or not c[k].strip() or word_count(c[k]) > WHY_WORDS_MAX or banned_in(c[k])):
                errs.append(f'{at}: {k} is one plain line ({WHY_WORDS_MAX} words at most)')
    if spec['stage'] == 'after' and (done or started_new(spec)):
        shown = {c['approved'] for _, c in rows}
        for st, _stage, by in _designs(spec, info):
            want = by or st
            if want['id'] not in shown and _approved_pictures(want, info):
                shown.add(want['id'])
                errs.append(f'{want["id"]}: show the finished screen beside the one he approved ("{want.get("headline")}"): an After build row with "approved": "{want["id"]}" '
                            f'and "finished": the new picture{"s, by label" if len(_approved_pictures(want, info)) > 1 else ""}')
    return errs


# ── the two entrances ────────────────────────────────────────────────────────────────────────────

def check(spec):
    """(errors, warnings) for a build of this deck."""
    if not is_grows(spec) or spec.get('stage') not in STAGES:
        return [], []
    new, info = started_new(spec), step_info(spec)
    errs, warns = _overview_problems(spec, new) + _screen_problems(spec) + _states_shape(spec), []
    if errs:
        return errs, warns
    if new:
        errs += _row_problems(spec, info)
        for more in (mistakes.problems(spec), _state_problems(spec, info), _leftover_problems(spec, info)):
            errs, warns = errs + more[0], warns + more[1]
    return errs + _compare_problems(spec, info), warns


def finish_problems(path):
    """What the done gate adds for the growing deck at `path`: nothing for any other file or an older deck."""
    try:
        with open(path, encoding='utf-8') as f:
            raw = json.load(f)
        # Asked of the file as written: an older deck is let through even where today's reader refuses it.
        if not is_grows(raw) or not started_new({**raw, '_base': os.path.dirname(os.path.abspath(path)), '_stem': os.path.basename(path)[:-5]}):
            return []
        spec = load_spec(path)
    except (OSError, ValueError, SpecError) as e:
        return [f'the designs in {os.path.basename(path)} could not be checked: {e}']
    info = step_info(spec)
    return _state_problems(spec, info, True)[0] + _leftover_problems(spec, info, True)[0] + _compare_problems(spec, info, True)
