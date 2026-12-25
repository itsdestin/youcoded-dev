"""Deck spec: loading, crop-registry merge, and the writing rules the builder enforces.

WHY rules in code: on 2026-08-25 a taste argument went into a review as if it were a defect,
and prose reviews were rejected three times for being unreadable — so the deck's vocabulary
(headline · What changed · You'll notice · Risk) and its word limits are checked here, not
remembered. Spec: docs/archive/specs/2026-08-27-review-deck-v2-design.md §4–5."""
import json
import os
import re

from .shotmark import read_mark
from .live import APP_SCENARIOS, APP_VIEWS, PANE_WIDTH, RESERVED_PARAMS, is_app_pane, is_live, pane_width

HERE = os.path.dirname(os.path.abspath(__file__))
UI_REVIEW = os.path.dirname(HERE)
DEFAULT_THEMES = ['midnight', 'light', 'creme', 'dark', 'halftone-dimension', 'meadow-mist']


def is_shoot_crop_name(name, spec=None):
    """A shoot screen name (`"settings/sound"`) is the one crop-name shape no crops.json entry
    or spec `crops` override has ever used (checked repo-wide 2026-09-26, all "/"-free) — so an
    unrecognized name containing "/" is presumed to be one. Real existence is checked later,
    against the run's own manifest (deck/crops.py, which cannot be imported here — it imports
    FROM this module); this is only the fast, structural check that still catches a plain typo
    of a legacy crop name at validate() time, same as before shoot existed.
    A "#" marks one too (2026-10-02): a STATE of a screen (`first-run#authenticate`) needs no
    "/", and every first-run screen was refused as an unknown crop before this.
    A name a run's own manifest.json lists counts too, whatever its shape (2026-10-06,
    project-switcher friction proposal 7): `projects` — the Project View — has neither mark,
    and `projects@…` was refused. `spec` carries those names (load_spec, `_shoot_names`)."""
    name = name or ''
    if '/' in name or '#' in name:
        return True
    return bool(spec) and name.split('@')[0] in spec.get('_shoot_names', ())


def run_screen_names(runs):
    """Every screen name the shoot runs' own manifest.json files list (a run without one — an
    old shots-<plan> run, or a folder not shot yet — adds nothing). Read here, not through
    deck/crops.py, because crops.py imports from this module."""
    names = set()
    for folder in (runs or {}).values():
        try:
            with open(os.path.join(folder or '', 'manifest.json')) as f:
                names.update(e.get('name') for e in json.load(f) if isinstance(e, dict) and e.get('name'))
        except (OSError, ValueError, TypeError):
            continue
    return names


def crop_errors(spec, crop, where):
    """Errors for one step's (or variant's) `crop`: a known name, or a LIST of them composed
    side by side (deck/crops.py compose_pieces). Each piece is a name or {"crop", "label"}.
    WHY here as one function: three step kinds check a crop, and a list must never reach the
    plain `crop in spec['_crops']` test (a list is unhashable — the build would crash, not refuse)."""
    def unknown(name):
        return name not in spec['_crops'] and not is_shoot_crop_name(name, spec)
    if isinstance(crop, list):
        if len(crop) < 2:
            return [f'{where}: a list crop lays several pictures side by side — give at least two']
        out = []
        for i, piece in enumerate(crop):
            name = piece.get('crop') if isinstance(piece, dict) else piece
            if isinstance(piece, dict) and set(piece) - {'crop', 'label'}:
                out.append(f'{where}: piece {i + 1} of the crop list carries only "crop" and "label"')
            if not isinstance(name, str) or not name:
                out.append(f'{where}: piece {i + 1} of the crop list needs a crop name (a list inside a list is not allowed)')
                continue
            if unknown(name):
                out.append(f'{where}: unknown crop "{name}" in the crop list (a crops.json name or a shoot screen like "area/name")')
            label = piece.get('label', '') if isinstance(piece, dict) else ''
            if word_count(label) > 4:
                out.append(f'{where}: piece {i + 1}\'s label is {word_count(label)} words — a caption, keep it to four')
            for w in banned_in(label):
                out.append(f'{where}: piece {i + 1}\'s label uses banned word "{w}"')
        return out
    if crop and unknown(crop):
        return [f'{where}: unknown crop "{crop}" (add it to crops.json or the spec\'s "crops", '
                f'or name a shoot screen like "area/name")']
    return []


def needs_no_highlight(crop, spec=None):
    """A shoot screen boxes its own panel by default; a composite IS the focus. Only a legacy
    (or unresolvable) single crop name still needs a highlight written out on one picture."""
    return isinstance(crop, list) or is_shoot_crop_name(crop or '', spec)


# Whole-word, case-insensitive. "px" and numbers are fine — measurements are wanted.
# The marker a GENERATOR leaves where a session has to write the copy. Any field still
# carrying it blocks the build (validate) — `selfie` writes the pictures, but only the session
# that made the change can say what moved and what Destin will notice (design §6.4).
TODO = 'TODO:'
BANNED = ['token', 'primitive', 'selector', 'ipc', 'prop', 'props', 'reducer', 'handler',
          'component', 'tailwind', 'css class', 'react', 'dom', 'z-index']
TEXT_FIELDS = ['headline', 'changed', 'measured', 'notice', 'risk', 'surface', 'path',
               # The three parts of a question (below) are copy Destin reads, so the
               # banned-word rule reaches them exactly as it reaches every other field.
               'today', 'problem', 'proposal']
VARIANT_TEXT_FIELDS = ['label', 'summary', 'measured', 'risk']
# A decide OPTION is words only — no picture — so `cost` carries what it would cost to take it.
OPTION_TEXT_FIELDS = ['label', 'summary', 'measured', 'cost']
# The three parts of a question: what exists, what goes wrong, what would change (design §3.2).
QUESTION_FIELDS = ('today', 'problem', 'proposal')
# WHY refused: every one of these labels is a FIELD now, and a session that types them into a
# sentence instead ("Today: … Pro: fast") hands Destin one grey paragraph to unpick — which is
# exactly what the questions decks of 2026-09-01..04 did. Refuse the sentence, name the field.
INLINE_LABELS = ('today:', 'proposal:', 'problem:', 'pro:', 'pros:', 'con:', 'cons:', 'downside:', 'upside:')
INLINE_TARGET = {'today:': "the step's today field", 'problem:': "the step's problem field",
                 'proposal:': "the step's proposal field", 'pro:': 'pros', 'pros:': 'pros',
                 'upside:': 'pros', 'con:': 'cons', 'cons:': 'cons', 'downside:': 'cons'}
# "(recommended)" typed into a label instead of the flag — the page cannot badge it, and the
# letter reads as part of the option's name.
RECOMMENDED_RE = re.compile(r'\(?recommended\)?', re.I)
COUNT_WORD = {2: 'two', 3: 'three', 4: 'four'}
HEADLINE_MAX = 25
# The usual capture names: `today` is one picture; `before`+`after` is a pair. Any other short
# name is allowed too (`round3`): WHY (marketplace-detail friction, proposal 9b) — a slide
# comparing the latest round with an OLDER one had to borrow `today` and relabel it.
RUN_NAMES = ('today', 'before', 'after')
RUN_NAME_RE = re.compile(r'^[a-z][a-z0-9-]*$')
RISK_WARN = 40
# A contract row's `checkedBy` — who resolves it: a guard script, this deck's own answers,
# a running app probe, or a person. Task 4 reads this to pick its resolver.
CHECKED_BY = ('mechanical', 'deck', 'live-app', 'human')
# <deck key>#<step id> — the answered step a row's verdict comes from.
SOURCE_RE = re.compile(r'^[\w.-]+#[\w.-]+$')
# review:<path relative to the contract>#<finding id> — an ACCEPTED finding from the code
# reviewer's or UX tester's review file (feature-flow design §8e). WHY a second shape: those
# rows were never on a deck Destin answered, so they cannot point at a deck step; they point
# at the finding line instead, and contract.py checks that line says "accepted".
REVIEW_SOURCE_RE = re.compile(r'^review:[\w./-]+#[\w.-]+$')
# Each live pane boots its own copy of the app; four is the cap (spec: Non-goals).
MAX_LIVE_PANES = 4
# Wider than this and the row scrolls sideways, which defeats comparing the panes at all.
LIVE_FIT_WIDTH = 1600
AUTO_WARN_FRACTION = 0.6   # an auto-highlight covering more than this much of the crop is "whole surface"


def _warn_whole_crop_box(hl, sid, warnings):
    """A hand-placed box that covers the whole crop highlights nothing.

    WHY: the "covers N% of the crop" warning lives in crops.py and only runs for `auto`
    highlights, which measure the real pixel diff. So the way to silence it was to hand-place
    a box — and on 2026-09-09 a deck did exactly that, `[2, 2, 96, 96]`, i.e. 92% of the crop,
    drawing a rectangle around the entire dialog and calling it the change. That is a check
    passing for the wrong reason: the author had to write the box, so it reads as deliberate.
    Box units are percentages of the crop, so the coverage is arithmetic — no image needed.
    """
    box = hl.get('box')
    if not (isinstance(box, (list, tuple)) and len(box) == 4):
        return
    try:
        w, h = float(box[2]), float(box[3])
    except (TypeError, ValueError):
        return
    share = (w / 100) * (h / 100)
    if share > AUTO_WARN_FRACTION:
        warnings.append(
            f'{sid}: that box covers {round(share * 100)}% of the crop — it highlights nothing. '
            'Name an element, or drop the highlight and let the before/after pair do the work'
        )
# The live app writes the theme it is on to this file on every appearance change
# (desktop `appearance:set`). It is a plain file, never held open, so reading it is inside the
# live-app safety rule — and it is the only way a deck can know which palette Destin is looking
# at today. Overridable for tests; live_theme() re-reads the variable on every call.
APPEARANCE_FILE = os.environ.get('YOUCODED_APPEARANCE_FILE') or os.path.expanduser('~/.claude/youcoded-appearance.json')


class SpecError(Exception):
    pass


def workspace_root():
    """The directory that holds the sub-repo checkouts (youcoded/, wecoded-themes/).
    WHY walk up: this package usually runs from a worktree (worktrees/<name>/scripts/…), and a
    worktree holds only the workspace repo — the sub-repos are cloned once, at the root above
    worktrees/. Resolving relative to the package silently found nothing on 2026-08-27."""
    if os.environ.get('YOUCODED_WORKSPACE'):
        return os.environ['YOUCODED_WORKSPACE']
    d = HERE
    while True:
        if os.path.isdir(os.path.join(d, 'wecoded-themes', 'themes')):
            return d
        parent = os.path.dirname(d)
        if parent == d:
            raise SpecError('no workspace root above ' + HERE + ' holds wecoded-themes/themes (set YOUCODED_WORKSPACE)')
        d = parent


def strip_comments(node):
    """Drop every `_comment` key, at every depth, from a spec just read off disk.

    WHY: a template (`scripts/ui-review/templates/`) explains each field in place, next to the
    field, because a session writing its first deck of that kind has nothing else to copy from —
    and JSON has no comment syntax. The explanation is for the AUTHOR, never deck content, so it
    is removed before anything reads the spec: a page marker refuses any key it does not know,
    and an un-stripped comment would otherwise reach the page and the answers file. A value may
    be one line or a list of lines; either way the key goes.

    Any key STARTING `_comment` goes, not just the bare one, so a template can explain a field
    right beside it (`"_comment_headline"` next to `"headline"`) instead of describing eight
    fields in one blob at the top of the object. Templates: design §6.5."""
    if isinstance(node, dict):
        return {k: strip_comments(v) for k, v in node.items() if not k.startswith('_comment')}
    if isinstance(node, list):
        return [strip_comments(v) for v in node]
    return node


def load_spec(path):
    """Read a deck spec and fill in everything downstream assumes.

    `"theme": "fixed"` at the top level pins the deck to its OWN theme order — for a deck whose
    point is one specific theme. Without it the deck opens on whatever theme the live app is on
    (apply_live_theme, called by the CLI, not here: contract-check and the tests want the
    spec's own order)."""
    with open(path) as f:
        spec = json.load(f)
    # Before every rule below: a `_comment` is documentation for the author, not spec content.
    spec = strip_comments(spec)
    # WHY (Destin: a "pick one picture" slide was refused inside a growing deck, forcing a separate deck): turn such a slide into the question the deck already draws.
    from .choices import fold_choices
    if isinstance(spec.get('steps'), list):
        fold_choices(spec)
        # WHY (Destin, 2026-12-13): after-build rows he already approved before the build are marked so the page folds them (grows.mark_approved_before).
        if spec.get('grows') and spec.get('stage') == 'after':
            from .grows import mark_approved_before
            mark_approved_before(spec, os.path.dirname(os.path.abspath(path)), os.path.splitext(os.path.basename(path))[0])
    for k in ('title', 'key', 'out', 'steps'):
        if k not in spec or spec[k] is None:
            raise SpecError(f'spec is missing "{k}"')
    # `images` and `runs` describe a screenshot sweep. A deck whose every step is LIVE, WORDS-ONLY or a
    # CONTRACT has no screenshots to point at, so requiring them would make the author invent a folder and a
    # run that nothing ever reads. Everything downstream still wants a run NAME, so default it.
    if no_pictures(spec):
        spec.setdefault('runs', {'today': None})
    else:
        for k in ('images', 'runs'):
            if k not in spec or spec[k] is None:
                raise SpecError(f'spec is missing "{k}"')
    bad = [r for r in spec['runs'] if not RUN_NAME_RE.match(r)]
    if bad:
        raise SpecError('a run is named with lowercase letters, digits and dashes (today, before, after, round3…) — not ' + ', '.join(bad))
    if not spec['runs']:
        raise SpecError('runs must name at least one capture (today, or before and after)')
    spec['_base'] = os.path.dirname(os.path.abspath(path))
    spec['_stem'] = os.path.splitext(os.path.basename(path))[0]
    # Run folders are documented as "relative to this file" (templates/*.json)
    # and were resolved against the CURRENT DIRECTORY instead, so a relative
    # path only worked if you happened to run from beside the spec. From
    # anywhere else every crop reported "not captured" and the deck built with
    # no pictures — an empty deck, not an error. Make the documentation true.
    spec['runs'] = {
        name: (folder if not folder or os.path.isabs(folder) else os.path.join(spec['_base'], folder))
        for name, folder in spec['runs'].items()
    }
    with open(os.path.join(UI_REVIEW, 'crops.json')) as f:
        shared = json.load(f)
    shared.pop('_comment', None)
    spec['_crops'] = {**shared, **spec.get('crops', {})}
    spec['_shoot_names'] = run_screen_names(spec['runs'])
    spec.setdefault('themes', list(DEFAULT_THEMES))
    # "fixed" is the only value this key takes; anything else is a typo that would otherwise be
    # ignored in silence, and the deck would open on a theme the author thought they had pinned.
    if 'theme' in spec and spec['theme'] != 'fixed':
        raise SpecError(f'spec has "theme": {json.dumps(spec["theme"])} — the only accepted value is "fixed", '
                        'which keeps the deck on its own theme order')
    return spec


def live_theme():
    """The theme Destin's app is on right now, or None when we cannot tell.

    WHY silent: a deck must still build on a machine with no YouCoded install, a first run
    before the app has ever saved its appearance, or a half-written file — the theme is a
    nicety, and a missing one just leaves the deck on the spec's own first theme."""
    path = os.environ.get('YOUCODED_APPEARANCE_FILE') or APPEARANCE_FILE
    try:
        with open(path) as f:
            t = json.load(f).get('theme')
    except (OSError, ValueError, AttributeError):
        return None
    return t if isinstance(t, str) and t else None


def captured(spec, theme):
    """True when every picture step in the deck already has its crop cut for `theme`, in every
    run. A deck with no picture steps is trivially captured. Mirrors build_page's existence
    check (a choice step's variants come from the LAST run only; a step with its own `themes`
    list is only checked in those), because that is the check that would fail the build if we
    opened on a theme nothing was shot in."""
    from .crops import image_name   # imported here: crops.py imports this module at load time
    base = os.path.join(spec['_base'], spec.get('images') or '')
    for st in spec['steps']:
        if is_page(st) or is_live(st) or is_words(st) or is_clip(st):
            continue   # no picture of its own — a marker, a running app, written words, a recording
        # Fix (review, 2026-09-05): a step with its OWN themes list (a real-app capture that
        # exists in one theme) is never rendered in any other theme — build_page only checks the
        # themes in step_themes(). Demanding its crop here refused the live theme on every deck
        # that mixes a broad theme list with one narrowly-themed step (chatsearch-gate has one).
        if st.get('themes') and theme not in st['themes']:
            continue
        runs = step_runs(spec, st)
        if is_choice(st):
            if not all(os.path.exists(os.path.join(base, image_name(v['crop'], theme, runs[-1]))) for v in st['variants']):
                return False
            continue
        if not all(os.path.exists(os.path.join(base, image_name(st['crop'], theme, r))) for r in runs):
            return False
    return True


def apply_live_theme(spec, override=None, log=lambda m: None):
    """Open the deck on the theme Destin is actually using, and say so when we cannot.

    Destin (2026-09-04): every deck opened on Midnight because specs list it first, while his
    app was on Golden Sunbreak — the deck showed him a palette he does not use. Returns the
    theme the deck opens on and moves it to the front of `spec['themes']`, which is what the
    page's first paint, its theme pills AND every live pane's address are built from
    (build.py `_live_step`).

    Order: `--theme` wins; `"theme": "fixed"` in the spec pins its own order; else the live
    app's theme, moved to the front when the deck lists it, added at the front when the deck
    has no pictures (nothing to shoot) or the crops for it already exist. A theme with no
    colours anywhere, or one nothing was shot in, is refused with a printed line rather than a
    silently wrong-looking deck."""
    first = spec['themes'][0]

    def settle(t):
        spec['_open_theme'] = t
        return t

    want = override
    if want is None:
        if spec.get('theme') == 'fixed':
            return settle(first)
        want = live_theme()
    if not want or want == first:
        return settle(first)
    # "live theme X" reads wrong when Destin typed --theme X himself, so name what we followed.
    what = 'theme' if override else 'live theme'
    from .build import theme_tokens   # imported here: build.py imports this module at load time
    try:
        theme_tokens([want])
    except SpecError:
        log(f'{what} {want} has no colours here — opening on {first}')
        return settle(first)
    if want in spec['themes']:
        spec['themes'].remove(want)
    elif not captured(spec, want):
        log(f'{what} {want} is not captured in these runs — opening on {first}')
        return settle(first)
    spec['themes'].insert(0, want)
    return settle(want)


def step_themes(spec, step):
    """The themes a step is shown in: its own `themes` list when it has one, else the deck's.
    WHY: a real-app capture (the Electron pass — terminal, live session) exists in ONE theme, the
    profile's; without a per-step list that surface could never sit in a six-theme deck."""
    return list(step.get('themes') or spec['themes'])


def all_themes(spec):
    """Every theme any step uses, deck order first, in first-seen order."""
    seen = list(spec['themes'])
    for st in spec['steps']:
        for t in st.get('themes') or []:
            if t not in seen:
                seen.append(t)
    return seen


def is_choice(step):
    """A CHOICE step asks one question of several pictures — pick one. Destin (2026-08-27):
    three variants of the same thing should not each get their own yes/no; they are one
    question on one page. Its pictures come from the deck's LAST run (today, or after)."""
    return bool(step.get('variants'))


def is_decide(step):
    """A DECIDE step asks one question of ONE picture and several WRITTEN options — pick one.
    Destin (2026-08-27): a two-sided question ("open it, or leave it closed?") answered with
    "Yes, build it / No, leave it" is ambiguous — yes to which half? CHOICE cannot ask it,
    because CHOICE needs a photograph of every option and the alternatives do not exist yet.
    Two panels: the picture of how it is today on the left, the options merged into the
    decision column on the right."""
    return bool(step.get('options'))


def is_clip(step):
    """A CLIP step shows a RECORDING per run (before/after, or today) instead of a still: an
    animation, a hover, a transition, a bug that only shows in motion. `clip` is a scene name
    (files at <images>/clips/<name>--<run>.webm, made by record-pair.sh) or {run: path}."""
    return bool(step.get('clip'))


def is_contract(step):
    """A CONTRACT step is the rows that define done (feature-flow design §3), rendered as a
    table and answered yes/no/other as ONE step. It is a WORDS step (is_words is true for it)
    that carries `rows`; keyed on the key's PRESENCE so an empty `rows: []` still reaches the
    contract validator ("a contract with no rows defines nothing") instead of the picture
    one ("missing crop"). Validation and the page come in Task 3 of the plan."""
    return 'rows' in step


def is_words(step):
    """A WORDS-ONLY step has no picture at all — `"words": true`, an explicit flag rather than
    "no crop", so a step that merely forgot its crop is still an error and never renders
    silently pictureless. With `options` it is a decide (pick one of the written options, or
    Other); with `rows` a contract; otherwise a statement to approve (`changed` + `notice`
    are its body). Users: the QUESTIONS deck answered before anything is drawn, the contract,
    and the acceptance deck's human rows (feature-flow design §3, §5, §7)."""
    return step.get('words') is True or is_contract(step)


def is_dev(step):
    """A TRY-IT slide: the question is about the REAL app, running in its own dev window, and
    the deck's job is to carry the verdict rather than the picture.

    WHY it exists (Destin, 2026-09-06): a live pane is the renderer against a FAKE backend, so
    it can show how something looks and feels to touch but can never show that it works. The
    contract's `live-app` rows — the ones that say the feature actually does the thing — were
    therefore answered in chat and written down by hand, which is exactly the loose prose the
    deck exists to replace. This slide does not open anything; it prints the command and takes
    the answer."""
    return is_words(step) and 'dev' in step


def is_calls(step):
    """A CALLS list: a words step whose body is `calls` — small choices the assistant made
    itself, each `{id, call, why}`. Destin (2026-11-09, rethink Q-10) wanted these listed, not
    asked one by one and not made silently; each stands unless he marks it for change."""
    return is_words(step) and 'calls' in step


CALL_WORDS_MAX = 40
WHEN_WORDS_MAX, THEN_WORDS_MAX = 15, 25   # a row's one line: when a person runs into it, what changes for them
PART_WORDS_MAX = 60     # each of Today / The problem / Proposal
BULLET_WORDS_MAX = 25   # each pro or con


# ── round 7: a trail on a row or question, a fuller "More", and what a design reuses ────────────
# WHY (Destin, 2026-11-10, round 7). History: he marked the History button Failed ("i was
# expecting something that integrated a bit better and more clearly showed how the feature
# kinda evolved/refined over time and deck rounds") and picked "Each item carries its own trail".
# More: "i think these checks cards need to have more elaborate/expandable descriptiosn of what
# they actually entail and why they are/aren't recommended for the specific build". Reuse: the
# model should "adopt existing elements where possible and explain what styling/text/etc came
# from scratch", recorded "possibly behind an (i)".
STATES = ('new', 'changed', 'settled')
TRAIL_PARTS = ('round', 'asked', 'built', 'said')
TRAIL_WORDS_MAX = 60     # each part of one trail step
MORE_WORDS_MAX = 120     # each part of a row's More
MORE_PARTS = ('does', 'returns', 'why', 'today', 'problem', 'change', 'affects', 'alternatives', 'pros', 'cons')
# WHY (Destin, round 12 & Dec 19: a row's More should be "more similar to our existing context/pros/cons structure"
# and genuinely helpful to the decision): today / problem / change / affects / alternatives are text; pros and cons
# are short lists. does / returns / why stay for check rows.
MORE_LISTS = ('pros', 'cons')
# WHY (Destin, Dec 19: "we should be more thoughtful about what is actually shown on each card"): catches hollow
# proposals like "Pick one of these layouts" that waste a third of a question card saying nothing.
HOLLOW_PROPOSAL_RE = re.compile(r'^\s*(?:pick|choose|select)\s+(?:one|between|from|whichever)\b', re.I)
REUSE_ITEMS_MAX = 12


def _validate_state_trail(x, where, errors):
    """`state` and `trail` — on a list row or on a written question."""
    if x.get('state') is not None and x['state'] not in STATES:
        errors.append(f'{where}: state is new, changed or settled — what happened to this item since his last round')
    trail = x.get('trail')
    if trail is None:
        return
    if not isinstance(trail, list) or not trail:
        errors.append(f'{where}: trail is a list of steps, one per round, each with any of round, asked, built, said')
        return
    for i, t in enumerate(trail, 1):
        if not isinstance(t, dict) or not any(isinstance(t.get(k), str) and t[k].strip() for k in ('asked', 'built', 'said')):
            errors.append(f'{where}: trail step {i} needs at least one of asked (his words), built (what was built) or said (his reaction), as text')
            continue
        for k in TRAIL_PARTS:
            v = t.get(k)
            if v is None:
                continue
            if not isinstance(v, str) or not v.strip():
                errors.append(f'{where}: trail step {i}: {k} is plain text, or left out')
            elif word_count(v) > TRAIL_WORDS_MAX:
                errors.append(f'{where}: trail step {i}: {k} is {word_count(v)} words (max {TRAIL_WORDS_MAX}) — quote the part that matters')
        for k in t:
            if k not in TRAIL_PARTS:
                errors.append(f'{where}: trail step {i} has "{k}" — a trail step holds round, asked, built, said')
        # `built` is the assistant's own copy; `asked` and `said` are HIS words, quoted as he wrote them.
        if isinstance(t.get('built'), str):
            for w in banned_in(t['built']):
                errors.append(f'{where}: trail step {i}: built uses banned word "{w}"')


def _validate_more(c, where, errors):
    """A row's fuller explanation: `{does, returns, why}` (any of them) or one plain string."""
    more = c.get('more')
    needs = c.get('result') in ('run', 'skip')
    if more is None:
        if needs:
            errors.append(f'{where}: a check he switches on or off needs "more" with at least does (what it actually does, step by step) and why (why it is or is not suggested for this build) — a switch he cannot understand was his complaint')
        return
    parts = {'does': more} if isinstance(more, str) else more
    if not isinstance(parts, dict) or not parts:
        errors.append(f'{where}: more is a short text, or an object with {", ".join(MORE_PARTS)}')
        return
    for k, v in parts.items():
        if k not in MORE_PARTS:
            errors.append(f'{where}: more has "{k}" — it holds {", ".join(MORE_PARTS)}')
        elif k in MORE_LISTS:
            if not isinstance(v, list) or not v or not all(isinstance(x, str) and x.strip() for x in v):
                errors.append(f'{where}: more.{k} is a short list of plain lines, or left out')
            else:
                for x in v:
                    if word_count(x) > MORE_WORDS_MAX:
                        errors.append(f'{where}: a line of more.{k} is {word_count(x)} words (max {MORE_WORDS_MAX})')
                    for w in banned_in(x):
                        errors.append(f'{where}: more.{k} uses banned word "{w}"')
        elif not isinstance(v, str) or not v.strip():
            errors.append(f'{where}: more.{k} is plain text, or left out')
        else:
            if word_count(v) > MORE_WORDS_MAX:
                errors.append(f'{where}: more.{k} is {word_count(v)} words (max {MORE_WORDS_MAX}) — shorter, or split the row')
            for w in banned_in(v):
                errors.append(f'{where}: more.{k} uses banned word "{w}"')
    if needs and (isinstance(more, str) or not all(isinstance(more.get(k), str) and more[k].strip() for k in ('does', 'why'))):
        errors.append(f'{where}: a check he switches on or off needs more.does and more.why, not only some of it')


def _validate_reuse(x, where, errors):
    """`reuse` — what a design took from the app and what it made new: {from: [..], new: [..], note}."""
    r = x.get('reuse')
    if r is None:
        return
    if not isinstance(r, dict) or not r or any(k not in ('from', 'new', 'note') for k in r):
        errors.append(f'{where}: reuse is {{"from": [parts of the app it reuses], "new": [parts made from scratch], "note": one sentence}}')
        return
    for k in ('from', 'new'):
        v = r.get(k)
        if v is None:
            continue
        if not isinstance(v, list) or not v or len(v) > REUSE_ITEMS_MAX or not all(isinstance(i, str) and i.strip() for i in v):
            errors.append(f'{where}: reuse.{k} is a short list (up to {REUSE_ITEMS_MAX}) of plain names')
        else:
            for i in v:
                for w in banned_in(i):
                    errors.append(f'{where}: reuse.{k} uses banned word "{w}"')
    if r.get('note') is not None and (not isinstance(r['note'], str) or not r['note'].strip() or word_count(r['note']) > PART_WORDS_MAX):
        errors.append(f'{where}: reuse.note is one plain sentence (up to {PART_WORDS_MAX} words)')
    if not r.get('from') and not r.get('new'):
        errors.append(f'{where}: reuse names at least one reused part (from) or one new part (new)')


def _picture_size(path):
    """(width, height) of a picture file, or None when it cannot be read. Pillow when present,
    otherwise the PNG header (the only format the shoot tools write)."""
    try:
        from PIL import Image
        with Image.open(path) as im:
            return im.size
    except Exception:
        pass
    try:
        with open(path, 'rb') as f:
            head = f.read(24)
        if head[:8] == b'\x89PNG\r\n\x1a\n':
            return int.from_bytes(head[16:20], 'big'), int.from_bytes(head[20:24], 'big')
    except OSError:
        pass
    return None


# WHY (Destin, round 14: a 1400x85 header strip was an unreadable line in its tile): past this
# width-to-height ratio the tile can only show a thin strip, so the author is told to shoot a
# taller area. A warning, never a refusal: some pictures really are that shape.
WIDE_PICTURE_RATIO = 5


def _validate_calls(st, sid, errors, warnings=None):
    calls = st.get('calls')
    if not isinstance(calls, list) or not calls:
        errors.append(f'{sid}: calls is a non-empty list of {{id, call, why}}')
        return
    seen = set()
    for c in calls:
        has_text = lambda *ks: all(isinstance(c.get(k), str) and c[k].strip() for k in ks)   # noqa: E731
        if not isinstance(c, dict) or not has_text('id', 'call') or not (has_text('when', 'then') or has_text('why')):
            errors.append(f'{sid}: every call needs id, call (what was chosen), and either when (a person runs into it) and then (what changes for them), or why (the reason), as text')
            continue
        if c['id'] in seen:
            errors.append(f'{sid}: call id "{c["id"]}" is used twice')
        seen.add(c['id'])
        if c.get('result') is not None and c['result'] not in ('pass', 'fail', 'unclear', 'todo', 'run', 'skip'):
            errors.append(f'{sid}/{c["id"]}: result is pass, fail, unclear, todo (left for him to try), or before a build run / skip (a check he may switch on or off)')
        _validate_state_trail(c, f'{sid}/{c["id"]}', errors)
        _validate_more(c, f'{sid}/{c["id"]}', errors)
        # WHY (Destin, Dec 19: "i dont like whats behind the button and we should be more thoughtful"): warn when
        # a row's More holds only a single short field (e.g. a 10-word paraphrase of the row subtitle) so future
        # decks either give real decision context or leave More off when the row already stands on its own.
        m = c.get('more')
        if warnings is not None and not st.get('context') and not c.get('result') and isinstance(m, dict):
            filled = [k for k in ('today', 'problem', 'change', 'affects', 'alternatives', 'pros', 'cons') if m.get(k)]
            if len(filled) == 1 and filled[0] not in MORE_LISTS and isinstance(m[filled[0]], str) and word_count(m[filled[0]]) < 25:
                warnings.append(f'{sid}/{c["id"]}: more has only one short "{filled[0]}" line — add real decision context (today/problem + change, pros/cons, or affects/alternatives) or omit more so the button earns its click')
        _validate_reuse(c, f'{sid}/{c["id"]}', errors)
        # `before` (round 3): the same screen before the change, so a row is a before/after pair.
        for pk in ('picture', 'before'):
            if c.get(pk) is None:
                continue
            pic = c[pk]
            if not isinstance(pic, str) or os.path.isabs(pic) or '..' in pic.split('/'):
                errors.append(f'{sid}/{c["id"]}: {pk} is a file path beside the spec (no leading slash, no "..")')
            elif not os.path.exists(os.path.join(st.get('_base', ''), pic)):
                errors.append(f'{sid}/{c["id"]}: {pk} {pic} does not exist beside the spec')
            elif warnings is not None:
                size = _picture_size(os.path.join(st.get('_base', ''), pic))
                if size and size[1] and size[0] / size[1] > WIDE_PICTURE_RATIO:
                    warnings.append(f'{sid}/{c["id"]}: {pk} {pic} is {size[0]}x{size[1]} — very wide and short, so it reads as a thin strip in its tile; shoot a taller area')
        if c.get('before') and not c.get('picture'):
            errors.append(f'{sid}/{c["id"]}: before needs a picture beside it — the after')
        # `wording` rows (round 3: a text box per label beside a small picture) are refused.
        # WHY (Destin, 2026-11-10): "this system is terrible… directly edit text on the real ui
        # surface so i can see it in context" — that is a `screen` step, after the build.
        if c.get('wording') is not None:
            errors.append(f'{sid}/{c["id"]}: wording rows are retired — after the build, add a step with "screen": a file saved by `shoot <name> --page`, and he retypes the words on the screen itself; before the build, wording is not asked')
        if (c.get('when') or c.get('then')) and (not has_text('when', 'then') or c.get('why')):
            errors.append(f'{sid}/{c["id"]}: when and then go together, and take the place of why (a reason goes in more)')
        for k, cap in (('call', CALL_WORDS_MAX), ('why', CALL_WORDS_MAX), ('when', WHEN_WORDS_MAX), ('then', THEN_WORDS_MAX)):
            if word_count(c.get(k)) > cap:
                errors.append(f'{sid}/{c["id"]}: {k} is {word_count(c[k])} words (max {cap}) — one line he can skim')
            for w in banned_in(c.get(k)):
                errors.append(f'{sid}/{c["id"]}: {k} uses banned word "{w}"')
    # WHY one kind of row per card (Destin, 2026-11-11, round 8: "why is it the only row in this card that
    # has the unclear/etc dropdown chip?… i don't know how we're organizing information"; round 9, K-1:
    # yes to three kinds, never mixed). A card is facts (`context`), rows that are his to change, or
    # results — so he never has to work out which rows are waiting on him.
    rows = [c for c in calls if isinstance(c, dict)]
    with_result = [c for c in rows if c.get('result')]
    if st.get('context') and with_result:
        errors.append(f'{sid}: a "for your information" list (context) carries no result chips — put results in their own list')
    elif with_result and len(with_result) != len(rows):
        without = ', '.join(c.get('id', '?') for c in rows if not c.get('result'))
        errors.append(f'{sid}: a card holds one kind of row — some rows have a result and some do not ({without}). Split it: results in one list, rows that are his to change in another, plain facts in a context list')
    # Checks (run / skip) and finished results may share a list: after a build, a check he skipped sits
    # beside the ones that ran, on the same Checks page.
    if st.get('fold_settled') is not None and not isinstance(st['fold_settled'], bool):
        errors.append(f'{sid}: fold_settled is true or false — true folds the rows marked settled into one line at the foot')
    for k in ('options', 'rows', 'today', 'answer'):
        if st.get(k):
            errors.append(f'{sid}: a calls list has no {k} — a call he wants changed gets its own text box')


def is_question(step):
    """A QUESTION step: a words step that asks something, keyed on `today` — the first of the
    three parts every question carries (what exists / what goes wrong / what would change).
    A contract is never one, and a STATEMENT to approve (yes/no relabels, `changed` +
    `notice`, no `today`) is deliberately exempt, so acceptance rows are unaffected."""
    return is_words(step) and not is_contract(step) and 'today' in step


# `stage` (growing decks): which of Understanding / Design / Before build / After build this page belongs to.
# WHY `imported_from` (round 18): a page `import-earlier` made names the older deck it came from, so running it again skips that deck.
# `part`: where on the decisions page what he only accepts here is filed; decisions.check refuses a part that is not there.
PAGE_FIELDS = ('id', 'page', 'intro', 'stage', 'imported_from', 'part')


def is_page(step):
    """A PAGE MARKER, not a step: `{"id": "P-2", "page": "What we promise", "intro": "..."}`
    starts a new page of a question deck. It asks nothing, so it gets no answer row, no line in
    the summary and no contract source — every reader of `steps` skips it (design 3.1)."""
    return 'page' in step


def tickable(step):
    """A "Yours to change" list: calls that are not background (`context`) and carry no `result`.
    WHY (Destin, round 9, then round 10 R-1 "Tick or change"): "i want to eliminate the scenario where
    a row gets accidentally taken as approved just because i didnt read or see it." Only this kind of
    list has a tick on each row; background and results lists behave as they always did."""
    return is_calls(step) and not step.get('context') and isinstance(step.get('calls'), list) \
        and bool(step['calls']) and not any(c.get('result') for c in step['calls'])


# Which of a row's pictures an area was drawn on. page.js reads this same pattern from the deck data, so keep it valid in both languages.
ROW_PIC = re.compile(r'^row (.+?)( before| (?:screen|approved|finished) \d+)?$')


def row_of_pic(step, pic):
    """The row of a "Yours to change" list that a mark's picture belongs to (`row <id>` or `row <id> before`), or None.
    WHY (Destin, round 13): a comment left on a row's picture is that row's comment, exactly like a pencil comment."""
    return listed_row_of_pic(step, pic) if step and tickable(step) else None


def listed_row_of_pic(step, pic):
    """The row a picture belongs to on ANY list, for naming it to a session; it does not make the mark that row's answer."""
    m = ROW_PIC.match(pic or '')
    return next((c for c in (step or {}).get('calls') or [] if m and c.get('id') == m.group(1)), None)


def row_states(step, a):
    """{row id: 'changed' | 'ok' | 'unlooked'} for a tickable list, from its saved answer `a`.
    WHY the legacy branch: a deck answered before round 10 carried `accepted: true` (or a list
    with changes and no `ok` at all) and meant "the rows I did not touch are fine". Those files must
    keep reading that way; only an answer written by the new page (it always writes `ok`, even
    empty) can say a row was not looked at."""
    a = a or {}
    ch, ok = a.get('changes') or {}, a.get('ok') or {}
    # WHY `not marks` (code review F4): an area dragged on a picture that is not one of this list's rows sets v='other' with no `ok`, and the new page
    # also writes that; it must never turn every untouched row into "approved". Only the old shape (rows commented, no ticks, no marks) reads as legacy.
    legacy = bool(a.get('accepted')) or ('ok' not in a and a.get('v') == 'other' and not a.get('marks') and bool(a.get('changes')))
    out = {}
    for c in step.get('calls') or []:
        r = c.get('id')
        out[r] = 'changed' if r in ch or any(row_of_pic(step, m.get('pic')) is c for m in a.get('marks') or []) else 'ok' if (ok.get(r) or legacy) else 'unlooked'
    return out


def unlooked_rows(step, a):
    """The rows of a tickable list he neither ticked nor changed, as spec row dicts."""
    st = row_states(step, a)
    return [c for c in step.get('calls') or [] if st.get(c.get('id')) == 'unlooked']


def words_only(spec):
    """Every step is a question, a statement or a contract: no picture, no live pane. This is
    the deck that renders as PAGES; anything else keeps one step per screen."""
    return bool(spec['steps']) and all(is_page(st) or is_words(st) for st in spec['steps'])


def has_contract(spec):
    """This deck defines or grades done — a contract or acceptance deck (feature-flow design §3,
    §7). Picture-free like a question deck, but NOT a pages deck: see pages()."""
    return any(is_contract(st) for st in spec['steps'])


def pages(spec):
    """The pages of a question deck — [{id, title, intro, steps: [step...]}] — or None when the
    deck has pictures or defines done. Destin (2026-09-04): "my mindset should stay in the same
    place for each set of questions, and only shift when moving to a new set", so with NO marker
    every question shares one page, titled with the deck's own title."""
    if not words_only(spec):
        return None
    # Fix (2026-09-05): a CONTRACT deck is picture-free too, so words_only() was true for it and
    # pages() silently claimed it — the chatgpt-signin acceptance deck became ONE 5,884px scroll
    # at 1440x900 whose first question to answer started at y=3739, below a 3,611px contract
    # table, under a header reading "page 1 of 1 · 0 of 8 answered" — which invites a Done press
    # before he has scrolled. Pages are a QUESTION-deck behaviour (design §3.1); a deck that
    # defines or grades done keeps one step per screen.
    if has_contract(spec):
        return None
    out = []
    for st in spec['steps']:
        if is_page(st):
            out.append({'id': st['id'], 'title': st.get('page') or '', 'intro': st.get('intro') or '', 'steps': [],
                        **({'stage': st['stage']} if st.get('stage') else {})})
            continue
        if not out:
            # No marker before the first question: the implicit first page, the deck's own title.
            out.append({'id': 'P-1', 'title': spec.get('title') or '', 'intro': '', 'steps': []})
        out[-1]['steps'].append(st)
    return out


def inline_label_errors(text, where, field, errors):
    """Refuse an inline "Today: …" / "Pro: …" label inside a field that has its own home for
    it. Matched case-insensitively at a word boundary, colon and all, so "professional" and
    "pro rata" are untouched."""
    low = (text or '').lower()
    for lab in INLINE_LABELS:
        if re.search(r'(?<![\w-])' + re.escape(lab), low):
            errors.append(f'{where}: {field} contains "{lab.capitalize()}" — put it in {INLINE_TARGET[lab]}')


def no_pictures(spec):
    """A deck with no picture steps at all — every step is live or words-only (a contract is
    words-only). It names no `images` folder and no `runs`; every code path that reaches for
    either bails out first (load_spec, crops.py, build.py, review-cards.py). Widens
    live.all_live."""
    # A page marker is not a step and has no picture of its own, so it never decides this.
    return bool(spec['steps']) and all(is_page(st) or is_live(st) or is_words(st) for st in spec['steps'])


def clip_files(spec, step):
    """{run: relative path to the .webm} for a clip step, and the same for posters (.webp)."""
    c = step['clip']
    runs = step_runs(spec, step)
    if isinstance(c, str):
        vids = {r: f"{spec['images']}/clips/{c}--{r}.webm" for r in runs}
    else:
        vids = {r: c.get(r) for r in runs}
    posters = {r: (re.sub(r'\.webm$', '.webp', v) if v else None) for r, v in vids.items()}
    return vids, posters


def run_names(spec):
    """Display order of the deck's runs: as written, except that `before` always comes just
    before `after` when both exist (a slide reads older on the left, newer on the right)."""
    r = list(spec['runs'].keys())
    if 'before' in r and 'after' in r:
        at = min(r.index('before'), r.index('after'))
        rest = [x for x in r if x not in ('before', 'after')]
        return rest[:at] + ['before', 'after'] + rest[at:]
    return r


def step_runs(spec, st):
    """Which captures THIS slide shows — its own `runs` list, or the deck's when it names none.

    WHY a slide may choose (Destin, 2026-09-06): `runs` used to be a property of the DECK, so a
    "here is today, build it?" point and a "here is before and after, keep it?" point could never
    sit together, and an author had to hand him two links for one ask. The run set is a property
    of the picture, not of the deck, so it lives on the slide. Kept in the deck's own order, so
    before still reads left of after however the slide lists them."""
    names = st.get('runs')
    if not names:
        return run_names(spec)
    order = run_names(spec)
    return [r for r in order if r in names]


def word_count(s):
    # A curly apostrophe (’, pasted from a word processor) must stay inside its word, or "it’s" counts as two.
    return len(re.findall(r"[\w'’-]+", s or ''))


def banned_in(text):
    low = (text or '').lower()
    return [w for w in BANNED if re.search(r'(?<![\w-])' + re.escape(w) + r'(?![\w-])', low)]


ALSO_WORDS_MAX = 6   # one screen name per entry, the way a person names it


def _headline_and_words(st, sid, errors):
    """The two checks every step kind performs identically, verbatim, today.

    Deliberately NOT the themes-shape or risk-length checks, which only LOOK shared:
    _validate_clip takes no `warnings` argument and performs neither, so folding those in
    would quietly start validating clip steps that aren't validated today — a behaviour
    change wearing a refactor's clothes. That tidy-up, if wanted, is its own commit."""
    if word_count(st.get('headline')) > HEADLINE_MAX:
        errors.append(f'{sid}: headline is {word_count(st["headline"])} words (max {HEADLINE_MAX})')
    for k in TEXT_FIELDS:
        for w in banned_in(st.get(k)):
            errors.append(f'{sid}: {k} uses banned word "{w}"')
    # `alsoChanges`: the other screens a SHARED change reaches, by the names a person knows them
    # by. WHY (close-session friction, proposal 15): changing the close prompt's shared card
    # changed Session details on four surfaces, and no slide could say "this also changes X".
    also = st.get('alsoChanges')
    if also is not None:
        if not isinstance(also, list) or not also or not all(isinstance(x, str) and x.strip() for x in also):
            errors.append(f'{sid}: alsoChanges is a list of screen names, e.g. ["Session details", "Resume → Organize"]')
        else:
            for x in also:
                if word_count(x) > ALSO_WORDS_MAX:
                    errors.append(f'{sid}: alsoChanges "{x}" is {word_count(x)} words — a screen name, {ALSO_WORDS_MAX} at most')
                for w in banned_in(x):
                    errors.append(f'{sid}: alsoChanges uses banned word "{w}"')


def box_errors(box, sid):
    """A hand-placed box is [left, top, width, height] in PERCENT of the crop.

    WHY (2026-09-10): crops.py hands the four numbers to page.js unchanged, and page.js writes
    them as left/top/width/height percentages. Pixel values drew the box off the picture or not
    at all, with nothing refusing them; one review deck took two extra rebuilds to find that out.
    """
    if (not isinstance(box, list) or len(box) != 4
            or not all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in box)):
        return [f'{sid}: highlight box must be four numbers [left, top, width, height], in percent of the crop']
    left, top, width, height = box
    if min(box) < 0 or width <= 0 or height <= 0 or left + width > 100 or top + height > 100:
        return [f'{sid}: highlight box {box} leaves the picture — box numbers are PERCENT of the crop (0-100), not pixels']
    return []


def _validate_history(spec, errors):
    """`earlier`: spec files of this topic's earlier rounds, beside this one, newest first.
    `related`: other decks or documents on the same subject, each {title, path}. Both feed the
    History panel (build.py _history)."""
    base = spec.get('_base', '')
    ok = lambda p: isinstance(p, str) and p and not os.path.isabs(p) and '..' not in p.split('/')
    earlier = spec.get('earlier')
    if earlier is not None:
        if not isinstance(earlier, list) or not all(ok(p) and p.endswith('.json') for p in earlier):
            errors.append('earlier is a list of spec files beside this one (the earlier rounds of this topic, newest first)')
        else:
            for p in earlier:
                if not os.path.exists(os.path.join(base, p)):
                    errors.append(f'earlier: {p} does not exist beside the spec')
    related = spec.get('related')
    if related is not None:
        if not isinstance(related, list) or not all(isinstance(r, dict) and isinstance(r.get('title'), str) and r['title'].strip() and ok(r.get('path')) for r in related):
            errors.append('related is a list of {title, path, how} — other decks or documents on this subject, paths beside the spec, and one line on how each relates')
        else:
            # `how` (round 7; round 2 asked for "a list at the top of a deck, with one line on how each relates")
            for r in related:
                if r.get('how') is not None and (not isinstance(r['how'], str) or not r['how'].strip() or word_count(r['how']) > CALL_WORDS_MAX):
                    errors.append(f'related: {r["title"]}: how is one plain line (up to {CALL_WORDS_MAX} words) on how this deck relates')
            for r in related:
                if not os.path.exists(os.path.join(base, r['path'])):
                    errors.append(f'related: {r["path"]} does not exist beside the spec')


# ── the two lists an after-build deck must carry ─────────────────────────────────────────────────
# WHY (Destin: "what did you have to adjust"; feature-flow step 5): after a build he must see, as rows he
# can tick or answer, what changed from the plan while building and each code-review finding. These
# were only a written rule, so a session could skip them. Now the builder refuses an after-build deck
# without them and the done gate (gate.py) fails when they are missing or he has not answered a row.
# Markers (all explicit, all in the spec): a list step says `"list": "changed-while-building"` or
# `"list": "found-in-review"`; a check row says `"check": "code-review"`.
# The last two belong to a hands-off deck (grows.hands_off_errors refuses them anywhere else).
LIST_KINDS = ('changed-while-building', 'found-in-review', 'asked-for', 'choices-made')
BUILT_VALUES = ('as planned', 'adjusted')
ADJUSTED_WHY_MIN = 3     # words: a bare "ok" is not a reason


def is_after_build(spec):
    """True for the deck he reads AFTER the build: `"build": "after"`, a growing deck AT stage `after`,
    or the walkthrough convention that the after-build file is named `<feature>.walkthrough.after.json`
    (the name gate.py already looks for)."""
    return (spec.get('build') == 'after'
            or (spec.get('grows') is True and spec.get('stage') == 'after')
            or str(spec.get('_stem') or '').endswith('.after'))


def _list_steps(spec, kind):
    return [st for st in spec.get('steps') or [] if isinstance(st, dict) and st.get('list') == kind]


def after_build_list_errors(spec):
    """Plain-language problems with the two required lists of an after-build deck (empty when fine)."""
    errs = []
    steps = [st for st in spec.get('steps') or [] if isinstance(st, dict)]
    for st in steps:
        if 'list' in st and st['list'] not in LIST_KINDS:
            errs.append(f'{st.get("id")}: list must be one of {", ".join(LIST_KINDS)}')
    changed = _list_steps(spec, 'changed-while-building')
    rows = [c for st in changed for c in (st.get('calls') or []) if isinstance(c, dict)]
    if not rows:
        errs.append('an after-build deck needs a list "What changed while building" ({"list": "changed-while-building", "calls": [...]}) '
                    'with at least one row: each row says "built": "as planned", or "built": "adjusted" with the reason in "why"')
    for st in changed:
        if st.get('context') or any(c.get('result') for c in st.get('calls') or [] if isinstance(c, dict)):
            errs.append(f'{st.get("id")}: "What changed while building" is a list he ticks or changes — no context list, no result chips')
        for c in st.get('calls') or []:
            if not isinstance(c, dict):
                continue
            where = f'{st.get("id")}/{c.get("id")}'
            if c.get('built') not in BUILT_VALUES:
                errs.append(f'{where}: a "What changed while building" row says "built": "as planned" or "built": "adjusted"')
            elif c['built'] == 'adjusted' and word_count(c.get('why')) < ADJUSTED_WHY_MIN:
                errs.append(f'{where}: an adjusted row says why it was adjusted, in "why" (at least {ADJUSTED_WHY_MIN} words)')
    reviewed = any(isinstance(c, dict) and c.get('check') == 'code-review' and c.get('result') in ('pass', 'fail', 'unclear')
                   for st in steps for c in (st.get('calls') or []))
    found = _list_steps(spec, 'found-in-review')
    if reviewed and not found:
        errs.append('the code review was run, so the deck needs a list "Found in review" ({"list": "found-in-review", "calls": [...]}): '
                    'one row per finding, or one row with "none_found": true and a plain sentence when it found nothing')
    for st in found:
        frows = [c for c in st.get('calls') or [] if isinstance(c, dict)]
        none = [c for c in frows if c.get('none_found') is True]
        if st.get('context') or any(c.get('result') for c in frows):
            errs.append(f'{st.get("id")}: "Found in review" is a list he ticks or changes — no context list, no result chips')
        if none and len(frows) != 1:
            errs.append(f'{st.get("id")}: "none_found" is the only row of a "Found in review" list that found nothing — drop it or the findings')
        if not frows:
            errs.append(f'{st.get("id")}: "Found in review" needs one row per finding, or one row with "none_found": true')
    for st in steps:
        for c in st.get('calls') or []:
            if isinstance(c, dict) and 'check' in c and not (isinstance(c['check'], str) and c['check'].strip()):
                errs.append(f'{st.get("id")}/{c.get("id")}: check names which check the row reports, e.g. "code-review"')
    return errs


def validate(spec):
    """Returns (errors, warnings) as 'step-id: message' lines. Errors block crop/build."""
    errors, warnings, ids = [], [], set()
    _validate_history(spec, errors)
    for i, st in enumerate(spec['steps']):
        # A slide may show fewer captures than the deck holds, so "is this a before/after?" is
        # asked per slide rather than once for the whole deck.
        two_runs = len(step_runs(spec, st)) == 2
        sid = st.get('id') or f'step {i + 1}'
        if not st.get('id'):
            errors.append(f'{sid}: missing id')
        elif st['id'] in ids:
            errors.append(f'{sid}: duplicate id')
        ids.add(st.get('id'))
        # A PLACEHOLDER, before any kind-specific rule: a generated deck must not be servable
        # until its descriptions are written. WHY (2026-09-05): `selfie` shipped every step with
        # the same two generic sentences, and Destin answered five of them "i have literally no
        # idea what i'm supposed to be looking at ... make this review deck more useful".
        for k, v in st.items():
            if isinstance(v, str) and v.strip().startswith(TODO):
                errors.append(f'{sid}: {k} is still a placeholder — replace the "{TODO} …" line '
                              'with what actually changed on this page and what Destin will notice')
        # HOW he answers, checked once for every kind: `pick: "several"` needs something to
        # pick between, and a written answer cannot also be a pick-one.
        if 'pick' in st and st['pick'] not in ('one', 'several'):
            errors.append(f'{sid}: pick must be "one" or "several"')
        elif st.get('pick') == 'several' and not (st.get('options') or st.get('variants')):
            errors.append(f'{sid}: pick "several" needs options or variants to pick between')
        if not is_calls(st):
            _validate_state_trail(st, sid, errors)
            _validate_reuse(st, sid, errors)
        if 'answer' in st and st['answer'] != 'words':
            errors.append(f'{sid}: answer must be "words" — the only shape whose answer is typed')
        if st.get('answer') == 'words' and (st.get('options') or st.get('variants')):
            errors.append(f'{sid}: a written answer and a list to pick from are two different '
                          f'questions — drop one')
        if st.get('optional') is not None and (st['optional'] is not True or st.get('answer') != 'words'):
            errors.append(f'{sid}: optional is true, on a written answer ("answer": "words") he may skip; skipping it then counts as his answer')
        if st.get('prompt') and st.get('answer') != 'words':
            errors.append(f'{sid}: prompt is the placeholder in a written answer — add "answer": "words"')
        # A slide's own `runs` must be captures the deck actually holds, or its pictures would
        # be looked for in a folder nobody named.
        if 'runs' in st:
            if not isinstance(st['runs'], list) or not st['runs']:
                errors.append(f'{sid}: runs must be a list naming the captures this slide shows')
            else:
                unknown = [r for r in st['runs'] if r not in spec['runs']]
                if unknown:
                    errors.append(f'{sid}: runs names {", ".join(unknown)}, which the deck does not '
                                  f'capture (it has {", ".join(run_names(spec))})')
        # A PAGE MARKER first of all: it is not a step, so none of the step rules apply to it.
        if is_page(st):
            _validate_page(spec, st, sid, i, errors)
            continue
        # Live FIRST: both the choice path and the default path *require* a crop, and a live
        # step turns that requirement off rather than inheriting it.
        if is_live(st):
            _validate_live(spec, st, sid, errors, warnings)
            continue
        if is_words(st):
            _validate_words(spec, st, sid, errors, warnings)
            continue
        if is_choice(st):
            _validate_choice(spec, st, sid, errors, warnings)
            continue
        if is_decide(st):
            _validate_decide(spec, st, sid, errors, warnings)
            continue
        if is_clip(st):
            _validate_clip(spec, st, sid, errors)
            continue
        for k in ('surface', 'path', 'crop', 'headline', 'changed', 'notice'):
            if not st.get(k):
                errors.append(f'{sid}: missing {k}')
        errors.extend(crop_errors(spec, st.get('crop'), sid))
        _headline_and_words(st, sid, errors)
        _validate_new(st, sid, two_runs, errors)
        hl = st.get('highlight', 'auto' if two_runs else None)
        if hl is None:
            # A shoot screen needs no highlight at all: its own panel is the default box
            # (deck/crops.py). Only a legacy (or unresolvable) crop name still requires one.
            if not needs_no_highlight(st.get('crop'), spec):
                errors.append(f'{sid}: one picture and nothing to compare it with — this slide needs a highlight (selector or text)')
        elif hl == 'auto':
            if not two_runs:
                errors.append(f'{sid}: "auto" highlight needs a before and an after run')
        elif hl == 'panel':
            # WHY (marketplace-detail friction, proposal 9d): a whole-page redesign changes 80–99%
            # of every crop, so "auto" warned "name an element instead" on every slide, with no
            # element to name. "panel" boxes the shoot screen's own panel in every run, quietly.
            if isinstance(st.get('crop'), list) or not is_shoot_crop_name((st.get('crop') or '').split('@')[0], spec):
                errors.append(f'{sid}: "panel" highlight needs ONE shoot screen crop (it boxes that screen\'s own panel)')
        elif isinstance(hl, dict):
            if not any(k in hl for k in ('selector', 'text', 'box')):
                errors.append(f'{sid}: highlight must be "auto", "panel" or have selector, text or box')
            elif 'box' in hl:
                warnings.append(f'{sid}: hand-placed box — prefer a selector so the rig measures it')
                _warn_whole_crop_box(hl, sid, warnings)
                errors.extend(box_errors(hl['box'], sid))
        else:
            errors.append(f'{sid}: highlight must be "auto", "panel" or an object')
        th = st.get('themes')
        if th is not None and (not isinstance(th, list) or not th or not all(isinstance(t, str) for t in th)):
            errors.append(f'{sid}: themes must be a non-empty list of theme names')
        if word_count(st.get('risk')) > RISK_WARN:
            warnings.append(f'{sid}: risk is {word_count(st["risk"])} words — keep it to one sentence')
        if st.get('measured') and not re.search(r'\d', st['measured']):
            warnings.append(f'{sid}: measured has no number in it')
    _images_folder_warning(spec, warnings)
    _stage_checklist(spec, errors)
    if 'build' in spec and spec['build'] not in ('before', 'after'):
        errors.append('build is "before" or "after" (an after-build deck must carry the lists of what changed while building and what the review found)')
    # WHY: only an after-build deck is held to the two lists; every other deck builds exactly as before.
    if is_after_build(spec):
        errors.extend(after_build_list_errors(spec))
    # WHY (Destin, rounds 1, 8 and 10: one deck that grows each round and keeps what he said): a spec
    # with "grows": true gets the extra checks in grows.py, including the refusal to lose an answer silently.
    from . import grows
    grows.validate_fields(spec, errors)
    if grows.is_grows(spec):
        if not words_only(spec) or has_contract(spec):
            errors.append('grows: a deck that grows is a question deck (pages of questions and lists; a question or a row may carry a picture; no contract). A pick between pictures is a step with "words": true and "variants" (id, label, summary, picture, shows), not a crop-based Choice slide')
        else:
            errors.extend(grows.problems(spec))
            from .reopen_diff import accepted   # here: it imports this module
            from .designs import started_new
            for sid in accepted(spec):   # everything else said about the card follows from this one leftover
                if not started_new(spec) and not any(e.startswith(f'{sid}: ') for e in errors):
                    continue   # an older deck that built before keeps building
                errors[:] = [e for e in errors if not e.startswith(f'{sid}: ')] + [f'{sid}: He has accepted this. Remove `reopened`.']
            # WHY (Destin picked "Label every picture"): an open topic's picture says whether it shows today, a proposal or the built screen.
            from .choices import label_errors
            errors.extend(label_errors(spec))
    return errors, warnings


def _validate_new(st, sid, two_runs, errors):
    """`"new": true` — ONE picture of something already BUILT that has no "before" (a new state:
    incognito, offline, a menu opened). It answers "Yes, keep it / No, remove it".
    WHY (games-social friction, proposal 5): a one-picture slide is otherwise a BRIEF and reads
    "Yes, build it / No, leave it" — the wrong words for a state already in the app, and every
    new practice state of the Games round reached Destin that way."""
    if 'new' not in st:
        return
    if st['new'] is not True:
        errors.append(f'{sid}: "new" is true or absent')
    elif two_runs:
        errors.append(f'{sid}: "new" is for ONE picture with no before — a before/after slide already '
                      f'reads keep / revert; drop "new" or show one run')


def _validate_page(spec, st, sid, i, errors):
    """A page marker starts a new page of a QUESTION deck (design 3.1). It carries nothing but
    its title and one line of intro — anything else means its author meant to write a step —
    it belongs only in a deck with no pictures, and it must actually have questions under it."""
    if [k for k in st if k not in PAGE_FIELDS]:
        errors.append(f'{sid}: a page marker carries only page and intro')
    # Fix (2026-09-05): `is_page` is keyed on the KEY's presence, not its value, so
    # `{"id": "P-2", "page": ""}` was still a marker — and rendered a page with no eyebrow,
    # no header title, nothing to tell it apart from the page before it.
    if not (st.get('page') or '').strip():
        errors.append(f'{sid}: a page marker needs a title in "page"')
    if not words_only(spec):
        errors.append(f'{sid}: pages are for question decks — this deck has pictures')
    elif has_contract(spec):
        # Same rule from the other side: pages() refuses a contract deck, so a marker left in one
        # would be silently dropped rather than drawn. Say so at build time instead.
        errors.append(f'{sid}: pages are for question decks — this deck defines done (it has a contract step)')
    # Its page runs to the NEXT marker, so a marker followed straight by another one is empty
    # even though there are questions further down the deck.
    mine = 0
    for nxt in spec['steps'][i + 1:]:
        if is_page(nxt):
            break
        mine += 1
    if not mine:
        errors.append(f'{sid}: an empty page')


def _validate_decide(spec, st, sid, errors, warnings):
    """Same picture rules as a normal step (one crop, one highlight), but the right-hand column
    is the options list instead of What changed / You'll notice."""
    for k in ('surface', 'path', 'crop', 'headline'):
        if not st.get(k):
            errors.append(f'{sid}: missing {k}')
    errors.extend(crop_errors(spec, st.get('crop'), sid))
    _headline_and_words(st, sid, errors)
    if 'new' in st:
        errors.append(f'{sid}: "new" is for a one-picture keep-or-remove slide, not a decide step')
    hl = st.get('highlight')
    if hl is None:
        # A shoot screen defaults to its own panel as the highlight (deck/crops.py) — only a
        # legacy (or unresolvable) crop name still needs one written out.
        if not needs_no_highlight(st.get('crop'), spec):
            errors.append(f'{sid}: a decide step needs a highlight (it shows one picture, so there is nothing to diff)')
    elif not (isinstance(hl, dict) and any(k in hl for k in ('selector', 'text', 'box'))):
        errors.append(f'{sid}: highlight must have selector, text or box')
    elif 'box' in hl:
        warnings.append(f'{sid}: hand-placed box — prefer a selector so the rig measures it')
        _warn_whole_crop_box(hl, sid, warnings)
    _validate_options(st, sid, errors, warnings, minimum=2)
    th = st.get('themes')
    if th is not None and (not isinstance(th, list) or not th or not all(isinstance(t, str) for t in th)):
        errors.append(f'{sid}: themes must be a non-empty list of theme names')
    if word_count(st.get('risk')) > RISK_WARN:
        warnings.append(f'{sid}: risk is {word_count(st["risk"])} words — keep it to one sentence')


def _validate_options(st, sid, errors, warnings, minimum):
    """The written options of a decide step. `minimum` is 2 for a picture decide (one option
    plus Other is a yes/no step in disguise) and 1 for a words-only question, where the
    recommended answer alone plus Other is exactly the shape Destin asked for (2026-09-01).
    Shared by both callers (a picture decide via _validate_decide, and a words question via
    _validate_question) — so every option-level rule below (the label refusals, the pros/cons
    shape, the recommended flag) holds for either kind. The `(recommended)`-in-a-label check
    and the inline-label scan of `summary` used to live only in _validate_question, which a
    picture decide step never reached — moved here 2026-09-05 because the design says "any
    option label", not "any words-question option label"."""
    opts = st['options']
    if not isinstance(opts, list) or len(opts) < minimum:
        errors.append(f'{sid}: a decide step needs at least {minimum} option{"s" if minimum > 1 else ""}')
        return
    if len(opts) > 3:
        warnings.append(f'{sid}: {len(opts)} options — more than three usually means two questions')
    seen = set()
    for i, o in enumerate(opts):
        oid = o.get('id') or f'option {i + 1}'
        if isinstance(o, dict):
            _validate_reuse(o, f'{sid}/{oid}', errors)
        if not o.get('id'):
            errors.append(f'{sid}: {oid} has no id')
        elif o['id'] in seen:
            errors.append(f'{sid}: duplicate option id "{o["id"]}"')
        seen.add(o.get('id'))
        if not o.get('label'):
            errors.append(f'{sid}/{oid}: missing label')
        elif RECOMMENDED_RE.search(o['label']):
            errors.append(f'{sid}/{oid}: "(recommended)" in a label — set "recommended": true on the option instead')
        # An option's body is now pros and cons (design §3.2); `summary` alone is still fine —
        # every deck written before this change has only that, and they must keep building.
        # Fix: a whitespace-only summary ("   ") must count as absent, or a blank-looking
        # option silently passes with nothing Destin can actually read (2026-09-05).
        summary = (o.get('summary') or '').strip()
        if not (o.get('pros') or o.get('cons') or summary):
            errors.append(f'{sid}/{oid}: an option needs pros, cons or a summary')
        inline_label_errors(o.get('summary'), f'{sid}/{oid}', 'summary', errors)
        for k in OPTION_TEXT_FIELDS:
            for w in banned_in(o.get(k)):
                errors.append(f'{sid}/{oid}: {k} uses banned word "{w}"')
        # Fix: pros/cons must be an actual list of short lines. A bare string used to slip
        # through here and iterate by CHARACTER in the loop below (banned_in on each letter),
        # and a blank line ("") in the list would render as a bullet with nothing on it.
        for k in ('pros', 'cons'):
            val = o.get(k)
            if val is None:
                continue
            if not (isinstance(val, list) and all(isinstance(line, str) and line.strip() for line in val)):
                errors.append(f'{sid}/{oid}: {k} must be a list of short lines')
                continue
            # A pro or a con is a sentence Destin reads, so it obeys the same vocabulary as the rest.
            for line in val:
                for w in banned_in(line):
                    errors.append(f'{sid}/{oid}: {k} uses banned word "{w}"')
        # Fix: `recommended` is read as a plain boolean everywhere it is used (page.js's
        # badge, the "at most one" count in _validate_question) — a truthy non-bool ("yes")
        # would badge silently, and a falsy non-bool ("no") would silently not.
        if o.get('recommended') is not None and not isinstance(o['recommended'], bool):
            errors.append(f'{sid}/{oid}: recommended must be true or false')
        if o.get('measured') and not re.search(r'\d', o['measured']):
            warnings.append(f'{sid}/{oid}: measured has no number in it')


_LIVE_CODE = (
    (re.compile(r'<\s*script', re.I), 'a <script>'),
    (re.compile(r'<[a-z][^<>]*\son[a-z]+\s*=', re.I), 'an inline handler (on…=)'),
    (re.compile(r'(?:java|vb)script\s*:', re.I), 'a javascript: address'),
    (re.compile(r'<\s*(?:object|embed|iframe)\b', re.I), 'an object/embed/iframe'),
    (re.compile(r'<meta[^>]+http-equiv\s*=\s*["\']?refresh', re.I), 'a meta refresh'),
    (re.compile(r'@import', re.I), 'an @import'),
)


def live_code_in(text):
    """What a "still" screen file carries that could run or load, in words; '' when it is clean."""
    for rx, what in _LIVE_CODE:
        if rx.search(text):
            return what
    return ''


def _validate_words(spec, st, sid, errors, warnings):
    """No picture, so every picture field is refused rather than required — the same stance
    as _validate_live. The question shape is the existing one: `options` → pick one. A
    contract (`rows`) is validated by _validate_rows, which this dispatches to."""
    for k in ('surface', 'path', 'headline'):
        if not st.get(k):
            errors.append(f'{sid}: missing {k}')
    for k in ('crop', 'clip', 'highlight', 'variants', 'live'):
        if st.get(k):
            errors.append(f'{sid}: a words step has no {k} — there is no picture')
    _headline_and_words(st, sid, errors)
    if is_contract(st):
        _validate_rows(spec, st, sid, errors)
    elif is_dev(st):
        _validate_dev(spec, st, sid, errors)
    elif is_calls(st):
        _validate_calls({**st, '_base': spec.get('_base', '')}, sid, errors, warnings)
    elif st.get('screen') is not None or st.get('liveScreen') is not None:
        # A SCREEN step (round 4): a still copy of an app screen (`shoot --page`) whose words he
        # retypes in place. Only after the build — before it there is no real screen to copy.
        f = st.get('screen')
        if f is None:
            pass   # a live-only step (`liveScreen` alone): the served deck runs the app and freezes it
        elif not isinstance(f, str) or not f.endswith('.html') or os.path.isabs(f) or '..' in f.split('/'):
            errors.append(f'{sid}: screen is an .html file beside the spec, saved by `shoot <name> --page` (no leading slash, no "..")')
        elif not os.path.exists(os.path.join(spec.get('_base', ''), f)):
            errors.append(f'{sid}: screen {f} does not exist beside the spec — save it with `node scripts/shoot/shoot.mjs <screen name> --page`')
        else:
            with open(os.path.join(spec.get('_base', ''), f), encoding='utf-8', errors='replace') as fh:
                text = fh.read()
            if 'data-frozen=' not in text[:4000]:
                errors.append(f'{sid}: screen {f} was not saved by `shoot --page` — a page with its own code cannot be shown for editing')
            elif live_code_in(text):
                # WHY (review 2026-11-10): the marker alone is trivially copied onto a hand-made
                # page. The file must also carry nothing that runs or loads from the network.
                errors.append(f'{sid}: screen {f} holds {live_code_in(text)} — a page with its own code cannot be shown for editing; save it again with `shoot --page`')
        # WHY `liveScreen` (Destin, 2026-11-10, on the frozen About popup: "i think the dropdown
        # menus in that about popup should probably still work?" — he chose "a switch above the
        # screen: Use it / Edit words"): the screen's name as `shoot --list` prints it. The served
        # deck then runs the practice app opened on it, and freezes it as it stands when he
        # switches to Edit words. `screen` stays as the picture shown when the app cannot run.
        ls = st.get('liveScreen')
        if ls is not None:
            if not isinstance(ls, str) or not re.fullmatch(r'[a-z0-9][a-z0-9-]*(/[a-z0-9-]+)*(#[a-z0-9-]+)?', ls):
                errors.append(f'{sid}: liveScreen is a screen name as `node scripts/shoot/shoot.mjs --list` prints it, like "settings/about"')
            elif not (spec.get('live') or {}).get('worktree'):
                errors.append(f'{sid}: liveScreen runs the practice app, so the deck needs "live": {{"worktree": "<name>"}} (the checkout whose app to run)')
        for k in ('options', 'rows', 'today', 'answer'):
            if st.get(k):
                errors.append(f'{sid}: a screen step has no {k} — he edits the words on the screen itself')
    # A words step with options is ALWAYS a question — there is no other reason to offer a
    # choice — so it owes the three parts even when its author forgot `today` entirely.
    elif is_question(st) or st.get('options'):
        _validate_question(st, sid, errors, warnings)
        _validate_pictures(spec, st, sid, errors)
    else:
        # A card that shows its screens says nothing in words that they do not already show.
        for k in () if st.get('screens') else ('changed', 'notice'):
            if not st.get(k):
                errors.append(f'{sid}: missing {k} (a words step with no options is a statement to approve; these are its body)')
    for k in ('yes', 'no'):
        if st.get(k) and word_count(st[k]) > 4:
            errors.append(f'{sid}: {k} label is {word_count(st[k])} words — a button, keep it under 5')
        # The label is button copy Destin reads — the banned-word rule applies to every
        # user-facing field, not just the ones with a word-count cap.
        for w in banned_in(st.get(k)):
            errors.append(f'{sid}: {k} label uses banned word "{w}"')
    th = st.get('themes')
    if th is not None and (not isinstance(th, list) or not th or not all(isinstance(t, str) for t in th)):
        errors.append(f'{sid}: themes must be a non-empty list of theme names')
    if word_count(st.get('risk')) > RISK_WARN:
        warnings.append(f'{sid}: risk is {word_count(st["risk"])} words — keep it to one sentence')


def picture_problem(spec, sid, pic):
    """Why `pic` cannot be shown on card `sid`, or None."""
    if not isinstance(pic, str) or not pic or os.path.isabs(pic) or '..' in pic.split('/'):
        return 'picture is a file path beside the spec (no leading slash, no "..")'
    if not os.path.exists(os.path.join(spec.get('_base', ''), pic)):
        return f'picture {pic} does not exist beside the spec'
    if not _not_the_app(spec) and not _settled(spec, sid) and read_mark(os.path.join(spec.get('_base', ''), pic)) is None:
        # A photographed drawing passes for the app and is not what would be built (Destin asked for real screens only).
        return (f'picture {pic} is not a real screenshot of the app. Build each design on your branch and take it '
                f'with `shoot` or `explore` (crop with `review-cards.py crop-shot`); never a frozen copy, mockup page or '
                f'edited image. A deck whose pictures are not of the app says so: "not_the_app": "<what they show>"')
    return None


def _validate_pictures(spec, st, sid, errors):
    """A written question, and each of its options, may carry `picture` — a file path relative
    to the spec — and a short `caption`. WHY (Destin, 2026-11-04): written options about a
    layout came back "need to see it"; refusing a missing file here keeps a broken-image icon
    off a page he is asked to decide on."""
    for where, x in [(sid, st)] + [(f'{sid}/{o.get("id")}', o) for o in (st.get('options') or []) if isinstance(o, dict)]:
        pic = x.get('picture')
        if pic is None:
            if x.get('caption'):
                errors.append(f'{where}: caption describes a picture — add "picture"')
            continue
        why = picture_problem(spec, sid, pic)
        if why:
            errors.append(f'{where}: {why}')
        for w in banned_in(x.get('caption')):
            errors.append(f'{where}: caption uses banned word "{w}"')


def _not_the_app(spec):
    """A deck about something other than the app (this deck tool, the website, a poster) names what its pictures show."""
    v = spec.get('not_the_app')
    return isinstance(v, str) and len(v.split()) >= 2


def _settled(spec, sid):
    """True when he already answered this topic in an earlier round of a growing deck and it is not reopened: its old
    pictures are history, and refusing them now would block every later round."""
    if not spec.get('grows'):
        return False
    st = next((s for s in spec.get('steps') or [] if isinstance(s, dict) and s.get('id') == sid), {})
    if st.get('reopened'):
        return False
    from .grows import earlier_rounds, real   # here, not at the top: grows imports this module
    try:
        return any(real(r['answers'].get(sid)) for r in earlier_rounds(spec))
    except Exception:
        return False


def _validate_question(st, sid, errors, warnings):
    """A words step that asks something (design §3.2). It says what exists, what goes wrong and
    what would change, each in its own field; its options carry their own pros and cons, and at
    most one of them is the recommended one — flagged, never written into the label."""
    for k in QUESTION_FIELDS:
        if not st.get(k):
            errors.append(f'{sid}: missing {k} (a question says what exists, what goes wrong, '
                          f'and what would change — today / problem / proposal)')
        else:
            inline_label_errors(st[k], sid, k, errors)
            # WHY a cap (Destin, 2026-11-09, rethink Q-9: a cap, "but … sufficient so as to
            # actually allow for useful descriptions"): "wall of text" and "way too much copy"
            # were repeated complaints. 97 in 100 past boxes already fit in 60 words; the ones
            # that did not were the walls.
            if word_count(st[k]) > PART_WORDS_MAX:
                errors.append(f'{sid}: {k} is {word_count(st[k])} words (max {PART_WORDS_MAX}) — say it shorter, or split the question')
    for o in st.get('options') or []:
        for k in ('pros', 'cons'):
            for b in (o.get(k) or []) if isinstance(o, dict) else []:
                if word_count(b) > BULLET_WORDS_MAX:
                    errors.append(f'{sid}/{o.get("id")}: a {k[:-1]} is {word_count(b)} words (max {BULLET_WORDS_MAX}) — one point per line')
    # `checked`: how, and when, the Today claim was confirmed (rethink Q-7). Optional by his
    # choice (Q-8: "clearer instructions rather than … additional automatic checks"), but when
    # present it is copy he reads behind the (i), so it obeys the same word rules.
    if st.get('checked') is not None:
        if not isinstance(st['checked'], str) or not st['checked'].strip():
            errors.append(f'{sid}: checked is one plain sentence — how and when Today was confirmed')
        else:
            for w in banned_in(st['checked']):
                errors.append(f'{sid}: checked uses banned word "{w}"')
    if not st.get('options'):
        return
    if warnings is not None and HOLLOW_PROPOSAL_RE.search(st.get('proposal') or '') and word_count(st.get('proposal')) < 18:
        warnings.append(f'{sid}: proposal just tells him to pick an option — state your recommended direction and why, or the real trade-off he is deciding')
    _validate_options(st, sid, errors, warnings, minimum=1)
    # Fix: the label refusal and the summary inline-label scan moved into _validate_options
    # (2026-09-05), which a picture decide step now shares — so only the "at most one
    # recommended" count stays a words-question-only rule here.
    opts = st['options'] if isinstance(st['options'], list) else []
    recommended = sum(1 for o in opts if isinstance(o, dict) and o.get('recommended'))
    if recommended > 1:
        errors.append(f'{sid}: {COUNT_WORD.get(recommended, recommended)} options are recommended — at most one')


def _validate_rows(spec, st, sid, errors):
    """The rows of a contract step (feature-flow design §3). Each row is one statement of what
    done means, who checks it, and the answered deck step it came from."""
    if st.get('options'):
        errors.append(f'{sid}: a contract step has no options — the rows are its body')
    rows = st['rows']
    if not isinstance(rows, list):
        errors.append(f'{sid}: rows must be a list')
        return
    sources = spec.get('sources') or {}
    seen = set()
    for i, r in enumerate(rows):
        rid = r.get('id') or f'row {i + 1}'
        if not r.get('id'):
            errors.append(f'{sid}: {rid} has no id')
        elif r['id'] in seen:
            errors.append(f'{sid}: duplicate row id "{r["id"]}"')
        seen.add(r.get('id'))
        if not r.get('statement'):
            errors.append(f'{sid}/{rid}: missing statement')
        # WHY: the statement becomes the acceptance deck's headline verbatim (feature-flow
        # design §5), which enforces HEADLINE_MAX on ITS OWN pass — a long statement sails
        # through contract-check, gets signed, then the acceptance deck refuses to build with
        # an error naming a field the contract's author never wrote. Catch it here instead.
        n = word_count(r.get('statement'))
        if n > HEADLINE_MAX:
            errors.append(f'{sid}/{rid}: statement is {n} words (max {HEADLINE_MAX}) — it becomes the acceptance deck\'s headline')
        for k in ('statement', 'threshold', 'note'):
            for w in banned_in(r.get(k)):
                errors.append(f'{sid}/{rid}: {k} uses banned word "{w}"')
        if r.get('checkedBy') not in CHECKED_BY:
            errors.append(f'{sid}/{rid}: checkedBy must be one of {", ".join(CHECKED_BY)}')
        if r.get('checkedBy') == 'mechanical' and not r.get('guard'):
            errors.append(f'{sid}/{rid}: a mechanical row needs a guard (a workspace-relative test or script path)')
        src = r.get('source') or ''
        if REVIEW_SOURCE_RE.match(src):
            pass  # a review file, not a deck — resolved by contract.py, never by `sources`
        elif not SOURCE_RE.match(src):
            errors.append(f'{sid}/{rid}: source must look like <deck key>#<step id> or review:<file>#<finding id>')
        elif src.split('#')[0] not in sources:
            errors.append(f'{sid}/{rid}: source deck "{src.split("#")[0]}" is not in the spec\'s "sources"')
        if 'verdict' in r:
            if r['verdict'] not in ('pass', 'fail'):
                errors.append(f'{sid}/{rid}: verdict must be pass or fail')
            if not r.get('evidence'):
                errors.append(f'{sid}/{rid}: a verdict needs evidence (what was run or looked at)')
    if not rows:
        errors.append(f'{sid}: a contract with no rows defines nothing')


def _validate_choice(spec, st, sid, errors, warnings):
    for k in ('surface', 'path', 'headline'):
        if not st.get(k):
            errors.append(f'{sid}: missing {k}')
    _headline_and_words(st, sid, errors)
    if 'new' in st:
        errors.append(f'{sid}: "new" is for a one-picture keep-or-remove slide, not a choice')
    vs = st['variants']
    if not isinstance(vs, list) or len(vs) < 2:
        errors.append(f'{sid}: a choice step needs at least 2 variants')
        return
    seen = set()
    for i, v in enumerate(vs):
        vid = v.get('id') or f'variant {i + 1}'
        if not v.get('id'):
            errors.append(f'{sid}: {vid} has no id')
        elif v['id'] in seen:
            errors.append(f'{sid}: duplicate variant id "{v["id"]}"')
        seen.add(v.get('id'))
        for k in ('label', 'crop', 'summary'):
            if not v.get(k):
                errors.append(f'{sid}/{vid}: missing {k}')
        errors.extend(crop_errors(spec, v.get('crop'), f'{sid}/{vid}'))
        for k in VARIANT_TEXT_FIELDS:
            for w in banned_in(v.get(k)):
                errors.append(f'{sid}/{vid}: {k} uses banned word "{w}"')
        hl = v.get('highlight')
        if hl is not None and not (isinstance(hl, dict) and any(k in hl for k in ('selector', 'text', 'box'))):
            errors.append(f'{sid}/{vid}: highlight must have selector, text or box (or be omitted — the whole picture is the thing)')
        if v.get('measured') and not re.search(r'\d', v['measured']):
            warnings.append(f'{sid}/{vid}: measured has no number in it')
    th = st.get('themes')
    if th is not None and (not isinstance(th, list) or not th or not all(isinstance(t, str) for t in th)):
        errors.append(f'{sid}: themes must be a non-empty list of theme names')
    if word_count(st.get('risk')) > RISK_WARN:
        warnings.append(f'{sid}: risk is {word_count(st["risk"])} words — keep it to one sentence')


def _validate_live(spec, st, sid, errors, warnings):
    """A LIVE step's panes ARE its picture, so every picture field is refused rather than
    required. Its QUESTION shape is unchanged: `variants` still means pick-one, their absence
    still means yes/no — live is a new source of picture, not a third kind of question."""
    for k in ('surface', 'path', 'headline'):
        if not st.get(k):
            errors.append(f'{sid}: missing {k}')
    _headline_and_words(st, sid, errors)
    live = st['live']
    if not isinstance(live, dict):
        errors.append(f'{sid}: live must be an object with "surface" and "round"')
        return
    # A pane shows EITHER an authored candidate (surface + round + candidate) or a real screen
    # of the app (app, or view). WHY round is required for a candidate: candidate ids are
    # unique only WITHIN a round and the registry keeps every round forever — close-prompt-body
    # reuses 'labelled' and 'one-line' across its ten, so an address without a round silently
    # shows the wrong design. An app screen has neither and must not be asked for them.
    app_step = is_app_pane(live) or any(is_app_pane(v) for v in st.get('variants') or [] if isinstance(v, dict))
    if not app_step:
        for k in ('surface', 'round'):
            if not live.get(k):
                errors.append(f'{sid}: live is missing {k} — a pane showing an authored design '
                              f'needs both, and one showing a screen of the app needs "app" instead')
    _validate_app_target(live, sid, errors)
    for k in ('crop', 'clip', 'highlight', 'options'):
        if st.get(k):
            errors.append(f'{sid}: a live step has no {k} — the pane IS the picture')
    if st.get('variants'):
        vs = st['variants']
        if not isinstance(vs, list) or not 2 <= len(vs) <= MAX_LIVE_PANES:
            errors.append(f'{sid}: a live pick-one needs 2 to {MAX_LIVE_PANES} variants '
                          f'(each pane boots its own copy of the app)')
            vs = vs if isinstance(vs, list) else []
        seen = set()
        for i, v in enumerate(vs):
            vid = v.get('id') or f'variant {i + 1}'
            if not v.get('id'):
                errors.append(f'{sid}: {vid} has no id')
            elif v['id'] in seen:
                errors.append(f'{sid}: duplicate variant id "{v["id"]}"')
            seen.add(v.get('id'))
            for k in ('label', 'summary'):
                if not v.get(k):
                    errors.append(f'{sid}/{vid}: missing {k}')
            if not (v.get('candidate') or is_app_pane(v)):
                errors.append(f'{sid}/{vid}: needs "candidate" (an authored design) or "app" '
                              f'(a screen of the running app)')
            _validate_app_target(v, f'{sid}/{vid}', errors)
            if v.get('crop'):
                errors.append(f'{sid}/{vid}: a live variant has no crop — the pane IS the picture')
            for k in VARIANT_TEXT_FIELDS:
                for w in banned_in(v.get(k)):
                    errors.append(f'{sid}/{vid}: {k} uses banned word "{w}"')
            if v.get('measured') and not re.search(r'\d', v['measured']):
                warnings.append(f'{sid}/{vid}: measured has no number in it')
        panes = len(vs)
    else:
        # No variants: this is an approve step, and it needs the same words any approve step
        # needs — otherwise the right-hand column has nothing in it. An APP pane is exempt from
        # `changed`: nothing changed, the pane is the app as it is, and "What changed" over a
        # real screen would be an invented sentence.
        for k in (('notice',) if app_step else ('changed', 'notice')):
            if not st.get(k):
                errors.append(f'{sid}: missing {k}')
        if not (live.get('candidate') or app_step):
            errors.append(f'{sid}: live needs "candidate" (one authored design) or "app" '
                          f'(one screen of the running app) — a step with no variants shows one pane')
        panes = 1
    if not (spec.get('live') or {}).get('worktree'):
        errors.append(f'{sid}: the deck needs "live": {{"worktree": "<name>"}} — serve boots that '
                      f'worktree\'s workbench, and every candidate in a review comes from one build')
    th = st.get('themes')
    if th is not None and (not isinstance(th, list) or not th or not all(isinstance(t, str) for t in th)):
        errors.append(f'{sid}: themes must be a non-empty list of theme names')
    if word_count(st.get('risk')) > RISK_WARN:
        warnings.append(f'{sid}: risk is {word_count(st["risk"])} words — keep it to one sentence')
    # A WARNING, never an error: the registry's real paneWidth lives in the other repo, so
    # this number is the spec's own `live.paneWidth` or the route's default — an estimate.
    # Panes WRAP now (page.js fitPanes: never wider than the stage, never a sideways scroll),
    # so a row of several is never the problem; one pane wider than any screen still is.
    width = pane_width(spec) if 'paneWidth' not in live else live['paneWidth']
    if width > LIVE_FIT_WIDTH:
        warnings.append(f'{sid}: a {width}px pane is wider than any screen the deck is read on '
                        f'and will scroll sideways — narrow the surface or make it fluid')


# What each stage of a feature MUST put in front of Destin, by the slide that does it.
# WHY a checklist rather than a deck TYPE (Destin, 2026-09-06): "each kind of way I'd want to
# present information should be an independent slide the model can add to any deck ... should
# still have a must-have X slide in Y deck." A type says which slides are ALLOWED, which is what
# forced one ask into several decks. A stage says which slides are REQUIRED, and leaves the rest
# of the deck to whatever actually explains the thing.
STAGES = {
    'ask': ('a question', lambda spec, st: is_question(st) or (is_words(st) and st.get('today'))),
    'design': ('something to look at and choose between',
               lambda spec, st: is_choice(st) or is_decide(st) or is_live(st) or (
                   not is_words(st) and not is_page(st) and len(step_runs(spec, st)) == 1)),
    'contract': ('the definition of done', lambda spec, st: is_contract(st)),
    'review': ('a change he can see',
               lambda spec, st: is_clip(st) or is_live(st) or is_dev(st) or st.get('new') is True or (
                   not is_words(st) and not is_page(st) and len(step_runs(spec, st)) == 2)),
    'accept': ('a statement to accept or reject',
               lambda spec, st: is_words(st) and not is_contract(st) and not st.get('today') and st.get('changed')),
}


def _stage_checklist(spec, errors):
    """A deck that names its stage must carry that stage's slide. Nothing is forbidden."""
    stage = spec.get('stage')
    # WHY (round 11): on a deck that grows, "stage" means the stage the deck is AT (understanding, design, before, after;
    # checked in grows.py), not one of these slide checklists. Every other deck keeps the old meaning.
    if stage is None or spec.get('grows') is True:
        return
    if stage not in STAGES:
        errors.append(f'stage "{stage}" is not one of ' + ', '.join(STAGES))
        return
    what, holds = STAGES[stage]
    if not any(holds(spec, st) for st in spec['steps'] if not is_page(st)):
        errors.append(f'a "{stage}" deck needs {what} — add the slide that asks it, '
                      f'or drop "stage" if this deck is something else')


def _validate_dev(spec, st, sid, errors):
    """A try-it slide needs somewhere to run and something to look for."""
    dev = st['dev']
    if not isinstance(dev, dict) or not dev.get('worktree'):
        errors.append(f'{sid}: dev needs {{"worktree": "<name or branch>"}} — the checkout the '
                      f'dev window runs, so the command can name it')
        return
    for k in ('changed', 'notice'):
        if not st.get(k):
            errors.append(f'{sid}: missing {k}')
    for k in ('options', 'rows'):
        if st.get(k):
            errors.append(f'{sid}: a try-it slide has no {k} — the answer is whether the real '
                          f'app did the thing')
    if dev.get('offset') is not None and not isinstance(dev['offset'], int):
        errors.append(f'{sid}: dev offset must be a whole number')


def _validate_app_target(d, sid, errors):
    """`app`/`view` name a workbench route, allow-listed so a typo is caught at build time
    instead of painting an empty pane nobody can explain."""
    if d.get('app') and d['app'] not in APP_SCENARIOS:
        errors.append(f'{sid}: app "{d["app"]}" is not a screen the workbench serves '
                      f'({", ".join(APP_SCENARIOS)})')
    if d.get('view') and d['view'] not in APP_VIEWS:
        errors.append(f'{sid}: view "{d["view"]}" is not a screen the workbench serves '
                      f'({", ".join(APP_VIEWS)})')
    if d.get('app') and d.get('view'):
        errors.append(f'{sid}: a pane shows one screen — name "app" or "view", not both')
    if is_app_pane(d) and d.get('candidate'):
        errors.append(f'{sid}: a pane shows a screen of the app OR an authored design, not both')
    # WHY (review F8): `params` adds workbench switches to an app pane; a non-object used to crash the build with an
    # AttributeError, and a key the pane already sets (theme, scenario…) silently overrode it.
    if 'params' in d:
        ps = d['params']
        if not isinstance(ps, dict) or not all(isinstance(k, str) and isinstance(v, str) for k, v in ps.items()):
            errors.append(f'{sid}: params must be an object of text to text, e.g. {{"pagesHome": "connected"}}')
        else:
            for k in ps:
                if k in RESERVED_PARAMS:
                    errors.append(f'{sid}: params may not set "{k}" — the pane already sets it ({", ".join(RESERVED_PARAMS)})')


def _images_folder_warning(spec, warnings):
    # A live-only deck names no images folder — and this runs at the END of validate(), so a
    # bare spec['images'] here would KeyError after every rule had already passed.
    if 'images' not in spec:
        return
    # WHY: the crops are named after the step, not the deck, so two specs pointed at one images
    # folder silently overwrite each other's pictures — the second build leaves the first deck
    # showing the second deck's screenshots, with no error anywhere.
    if spec['_stem'] not in spec['images']:
        warnings.append(f'images "{spec["images"]}" does not contain the spec name "{spec["_stem"]}" '
                        '— two decks sharing one images folder overwrite each other\'s pictures')


def _validate_clip(spec, st, sid, errors):
    for k in ('surface', 'path', 'headline', 'changed', 'notice'):
        if not st.get(k):
            errors.append(f'{sid}: missing {k}')
    for k in ('crop', 'highlight', 'variants', 'options'):
        if st.get(k):
            errors.append(f'{sid}: a clip step has no {k} — the recording IS the picture')
    _headline_and_words(st, sid, errors)
    c = st['clip']
    if isinstance(c, dict):
        for r in run_names(spec):
            if not c.get(r):
                errors.append(f'{sid}: clip has no file for run "{r}"')
    elif not isinstance(c, str) or not re.fullmatch(r'[\w.-]+', c):
        errors.append(f'{sid}: clip must be a scene name or {{run: path}}')


def separate_deck_problem(spec):
    """WHY (Destin, 2026-12-17, after a feature session made an 18-card separate deck on Dec 16: "just wanted to make sure we had fixed those issues"):
    "every feature uses its ONE growing deck" lived only in the instructions, so the builder still made old-style separate decks. Building a NEW deck that
    does not grow now needs a reason it belongs to no feature. Decks already answered (earlier rounds on disk) and signed contracts finish as they are.
    Checked by the commands that build a page for him (review-cards.py build/preview/serve), not by validate(), which also reads old decks."""
    if spec.get('grows') or has_contract(spec) or (isinstance(spec.get('one_off'), str) and spec['one_off'].strip()):
        return None
    from .grows import earlier_rounds
    if earlier_rounds(spec):
        return None
    return ('a feature\'s questions, drawings and walkthroughs go on its ONE growing deck: copy templates/growing.json ("grows": true, a "stage"), '
            'and bring older decks in with `review-cards.py import-earlier`. Only questions that belong to no feature get a separate deck: '
            'then add "one_off": "<why it belongs to no feature>".')
