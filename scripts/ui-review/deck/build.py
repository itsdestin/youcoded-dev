# scripts/ui-review/deck/build.py
"""Assemble one self-describing HTML page: page.html.tmpl + page.css + page.js + the theme tokens
+ the deck data as one JSON object. Refuses when a picture or a box is missing, or a writing
rule is broken — a deck with a hole in it is worse than no deck (spec §5)."""
import datetime
import hashlib
import html
import json
import os
import re
import shutil
import subprocess

from .crops import image_name, is_focus_crop
from .live import APP_PANE_HEIGHT, APP_PANE_WIDTH, is_app_pane, has_live, is_live, live_base, pane_url, pane_width
from . import designs, helpers, reopen_diff
from .grows import STAGES, STAGE_NAMES, answer_view, handled_view, is_grows, round_number, spec_bytes_at_commit, step_data, step_info, unseen_pages
from .spec import (QUESTION_FIELDS, ROW_PIC, SpecError, all_themes, clip_files, is_calls, is_choice, is_clip, is_contract,
                    is_decide, is_dev, is_page, is_question, is_words, pages, run_names, step_runs, step_themes, validate,
                    workspace_root)

HERE = os.path.dirname(os.path.abspath(__file__))
NICE = {'youcoded': 'YouCoded', 'youcoded-night': 'YouCoded Night', 'midnight': 'Midnight', 'dark': 'Dark', 'light': 'Light', 'creme': 'Crème', 'halftone-dimension': 'Halftone', 'meadow-mist': 'Meadow'}
TOKEN_KEYS = ['canvas', 'panel', 'inset', 'well', 'accent', 'on-accent', 'fg', 'fg-2', 'fg-dim', 'fg-muted', 'fg-faint', 'edge', 'link']
RADIUS_KEYS = ['radius-sm', 'radius-md', 'radius-lg']


def theme_tokens(themes):
    """Built-ins from tokens.json; community themes from their manifest (tokens + shape radii + dark flag)."""
    with open(os.path.join(HERE, 'tokens.json')) as f:
        builtin = json.load(f)
    # Community themes live in the wecoded-themes checkout at the WORKSPACE root — a worktree has none.
    theme_dirs = [os.path.join(workspace_root(), 'wecoded-themes', 'themes')]
    # WHY the installed themes too (Destin, 2026-11-11: every deck of this rethink opened in Midnight while
    # his app was on Ivory Schematic — "barely any of this looks like youcoded"). A theme he made or
    # installed himself lives only in the app's own theme folder, not in the registry checkout. It is
    # only READ here, never written.
    theme_dirs.append(os.path.join(os.path.expanduser('~'), '.claude', 'wecoded-themes'))
    # WHY the app's own built-in theme files too (2026-10-04): YouCoded and YouCoded Night are
    # built-ins that live as JSON in the app (themes/builtin/<slug>.json, the same tokens/dark
    # shape as a community manifest), not in globals.css or wecoded-themes — so a deck shot in
    # the app's DEFAULT themes refused to build. The session's own app checkout comes first
    # (a new built-in may exist only on its branch), then the shared one.
    builtin_rel = ('youcoded', 'desktop', 'src', 'renderer', 'themes', 'builtin')
    session_root = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
    builtin_dirs = [os.path.join(session_root, *builtin_rel), os.path.join(workspace_root(), *builtin_rel)]
    out = {}
    for t in themes:
        if t in builtin:
            out[t] = builtin[t]
            continue
        app_json = next((os.path.join(d, t + '.json') for d in builtin_dirs if os.path.exists(os.path.join(d, t + '.json'))), None)
        for d in ([os.path.dirname(app_json)] if app_json else []) + theme_dirs:
            mf = app_json if app_json and d == os.path.dirname(app_json) else os.path.join(d, t, 'manifest.json')
            if os.path.exists(mf):
                with open(mf) as f:
                    m = json.load(f)
                tok = {k: v for k, v in m.get('tokens', {}).items() if k in TOKEN_KEYS}
                tok.setdefault('link', tok.get('accent', '#58A6FF'))
                for k in RADIUS_KEYS:
                    if k in (m.get('shape') or {}):
                        tok[k] = m['shape'][k]
                tok['_dark'] = bool(m.get('dark', True))
                # WHY the theme's typeface (Destin, 2026-11-12, round 10, L-3: yes, "match the app"): a deck
                # in his colours but the deck's own typewriter face still read as a different product.
                # The family goes in as --font; a Google Fonts address (the only kind accepted) is loaded
                # when the deck opens, as the app does. Anything odd in either is ignored, not trusted.
                font = m.get('font') or {}
                fam = font.get('family') if isinstance(font, dict) else None
                if isinstance(fam, str) and fam.strip() and not re.search(r'[;{}<>\\]', fam):
                    tok['font'] = fam.strip() + ", system-ui, sans-serif"
                    url = font.get('google-font-url')
                    if isinstance(url, str) and url.startswith('https://fonts.googleapis.com/') and not re.search(r'[\s"\'()<>\\]', url):
                        tok['_fonturl'] = url
                out[t] = tok
                break
        else:
            raise SpecError(f'no tokens for theme "{t}" (not built in, no app theme file under {builtin_dirs}, no manifest under {theme_dirs})')
    return out


def tokens_css(tokens):
    # A stylesheet's @import lines must come before anything else in it.
    lines = sorted({f'@import url("{tok["_fonturl"]}");' for tok in tokens.values() if tok.get('_fonturl')})
    for t, tok in tokens.items():
        decl = ';'.join(f'--{k}:{v}' for k, v in tok.items() if not k.startswith('_'))
        # Fix: page.css's defaults live on a bare `:root{...}` (specificity 0,1,0) and match <html> too,
        # so a plain `[data-theme]` selector (also 0,1,0) tied on specificity — later-in-source page.css
        # won — and a community theme's radius (e.g. Halftone's 16px) never applied. `:root[data-theme]`
        # is 0,2,0, so the theme tokens always outrank the page defaults regardless of <style> order.
        lines.append(f':root[data-theme="{t}"]{{{decl};color-scheme:{"dark" if tok.get("_dark", True) else "light"}}}')
    return '\n'.join(lines)


def _choice_step(spec, st, boxes, run):
    return {
        'id': st['id'], 'kind': 'choice', 'surface': st['surface'], 'path': st['path'], 'headline': st['headline'],
        'notice': st.get('notice', ''), 'risk': st.get('risk', ''),
        'variants': [{'id': v['id'], 'label': v['label'], 'summary': v['summary'], 'measured': v.get('measured', ''), 'risk': v.get('risk', '')} for v in st['variants']],
        'images': {t: {v['id']: f'{spec["images"]}/{image_name(v["crop"], t, run)}' for v in st['variants']} for t in step_themes(spec, st)},
        'boxes': boxes.get(st['id'], {}),
        **({'themes': list(st['themes'])} if st.get('themes') else {}),
    }


def _option(o):
    # `pros`/`cons` are the option's body now and `summary` is optional beside them (design
    # §3.2); both lists are always present so page.js never has to test for the key.
    # Fix: `.strip()` — a summary of only spaces used to render an EMPTY paragraph under the
    # option's title, a blank gap with nothing in it. Blank now means no paragraph at all.
    return {'id': o['id'], 'label': o['label'], 'summary': (o.get('summary') or '').strip(),
            'pros': list(o.get('pros') or []), 'cons': list(o.get('cons') or []),
            'recommended': bool(o.get('recommended')),
            'measured': o.get('measured', ''), 'cost': o.get('cost', ''),
            # WHY: a written option may show a picture of itself (spec.py _validate_pictures).
            **({'picture': o['picture']} if o.get('picture') else {}),
            **({'caption': o['caption']} if o.get('caption') else {}),
            **{k: o[k] for k in ('screens', 'in_order') if o.get(k)},
            # WHY: the small corner label of a picture (today / proposed / built).
            **({'shows': o['shows']} if o.get('shows') else {}),
            # WHY (round 7): what the design reuses from the app, behind a small (i) on the option.
            **({'reuse': o['reuse']} if o.get('reuse') else {})}


# The rows keys, verbatim into deck data — page.js draws them as a table (feature-flow design §3).
ROW_KEYS = ('id', 'statement', 'checkedBy', 'guard', 'threshold', 'source', 'note', 'verdict', 'evidence', 'found')


def _decide_step(spec, st, boxes, runs):
    """One picture (the last run — how it is today) and the written options beside it."""
    return {
        'id': st['id'], 'kind': 'decide', 'surface': st['surface'], 'path': st['path'], 'headline': st['headline'],
        'notice': st.get('notice', ''), 'risk': st.get('risk', ''),
        'options': [_option(o) for o in st['options']],
        'images': {t: {r: f'{spec["images"]}/{image_name(st["crop"], t, r)}' for r in runs} for t in step_themes(spec, st)},
        'boxes': boxes.get(st['id'], {}),
        **({'themes': list(st['themes'])} if st.get('themes') else {}),
        **({'runs': runs} if st.get('runs') else {}),
        **({'labels': st['labels']} if st.get('labels') else {}),
        # Today / The problem / Proposal ride along exactly as on a words-only decide.
        # WHY (submit-ticket friction, proposal 20): validate accepted them and page.js draws
        # them, but this step dropped them — a picture decide reached Destin without them.
        **{k: st[k] for k in QUESTION_FIELDS + ('checked', 'trail', 'state', 'reuse') if st.get(k)},
    }


def dev_command(dev):
    """The exact `run-dev.sh` line for a try-it slide. `--label` is never optional: concurrent
    dev windows are told apart by their title, and a slide that opens one has a name for it."""
    cmd = f'bash scripts/run-dev.sh {dev["worktree"]} --label "{dev.get("label") or dev["worktree"]}"'
    if dev.get('offset') is not None:
        cmd += f' --offset {dev["offset"]}'
    if dev.get('profile'):
        cmd += f' --profile {dev["profile"]}'
    return cmd


def _words_step(spec, st):
    """No picture: the cards take the whole row (page.js lays a `words` step out without a
    stage). With `rows` it is a contract (a table, signed off yes/no); with `options` it
    answers like a decide; without either, like an approve — and `yes`/`no` relabel the
    buttons — "Holds / Fails" on an acceptance row, not "Yes, build it"."""
    d = {'id': st['id'], 'words': True, 'surface': st['surface'], 'path': st['path'], 'headline': st['headline'],
         'changed': st.get('changed', ''), 'measured': st.get('measured', ''),
         'notice': st.get('notice', ''), 'risk': st.get('risk', ''),
         'yes': st.get('yes', ''), 'no': st.get('no', ''),
         **({'themes': list(st['themes'])} if st.get('themes') else {})}
    if is_dev(st):
        # The command, spelled HERE where the worktree and the ports are both known, so the card
        # can print the exact line rather than a shape the reader has to fill in.
        d['kind'] = 'dev'
        d['command'] = dev_command(st['dev'])
        d['yes'] = st.get('yes') or 'Yes, it works'
        d['no'] = st.get('no') or 'No, it does not'
    elif is_contract(st):
        # The rows, verbatim, and the two buttons a sign-off needs; page.js draws `rows` as a table.
        d['kind'] = 'contract'
        d['rows'] = [{k: r.get(k, '') for k in ROW_KEYS} for r in st['rows']]
        d['yes'] = st.get('yes') or 'Yes, that is done'
        d['no'] = st.get('no') or 'No, something is missing'
    elif is_calls(st):
        # Small choices the assistant made itself: one line and its reason each; page.js gives
        # every line its own pencil and comment box.
        d['kind'] = 'calls'
        d['calls'] = [{k: c[k] for k in ('id', 'call', 'why', 'when', 'then', 'screens', 'in_order', 'differs', 'not_compared', 'picture', 'before', 'before_name', 'picture_name', 'shows', 'before_shows', 'decided', 'result', 'trail', 'state', 'more', 'reuse', 'approved_before') if c.get(k)} for c in st['calls']]
        if st.get('numbered'):
            d['numbered'] = True   # a behind-the-scenes story: the rows are steps, in order
        if st.get('context'):
            d['context'] = True    # facts to read, not choices: no pencils (round 5, E-1)
        if st.get('fold_settled'):
            d['fold_settled'] = True   # rows marked settled fold into one "Settled (n)" line (round 7)
        if st.get('gallery'):
            d['gallery'] = True    # every screen that changed, as tiles side by side (round 3, S-1)
    elif st.get('screen') or st.get('liveScreen'):
        # A still copy of an app screen whose words he retypes in place (round 4; freeze.mjs).
        d['kind'] = 'screen'
        d['screen'] = st.get('screen', '')
        # WHY (Destin, 2026-11-10: "the dropdown menus in that about popup should probably still
        # work"): the screen's name in the app's screen list. When the deck is served the card can
        # run the practice app on it ("Use it") and freeze it as it stands ("Edit words").
        if st.get('liveScreen'):
            d['liveScreen'] = st['liveScreen']
    elif st.get('options'):
        d['kind'] = 'decide'
        d['options'] = [_option(o) for o in st['options']]
        if st.get('none'):
            d['none'] = True   # a pick between pictures on a growing deck also offers "None of these" (deck/choices.py)
    elif is_question(st):
        # A question with nothing to pick between is answered Yes / No / Other, which is a
        # different answer row from both the decide and the statement — so it gets its own kind.
        d['kind'] = 'question'
    # The three parts of a question ride as their own keys; page.js draws one card each.
    # `picture`/`caption` ride with them: a file beside the spec, shown above the three cards.
    for k in QUESTION_FIELDS + ('picture', 'caption', 'shows', 'screens', 'in_order', 'cannot', 'unchanged', 'checked', 'trail', 'state', 'reuse'):
        if st.get(k):
            d[k] = st[k]
    matched = helpers.drawn(spec, st)
    if matched:
        d['matched'] = matched
    return d


def _clip_step(spec, st, runs):
    """Before | After (or Today) as recordings. No boxes: motion is the highlight."""
    vids, posters = clip_files(spec, st)
    return {'id': st['id'], 'kind': 'clip', 'surface': st['surface'], 'path': st['path'], 'headline': st['headline'],
            'changed': st['changed'], 'measured': st.get('measured', ''), 'notice': st['notice'], 'risk': st.get('risk', ''),
            'clips': {r: vids[r] for r in runs},
            'posters': {r: (posters[r] if posters[r] and os.path.exists(os.path.join(spec['_base'], posters[r])) else '') for r in runs},
            **({'runs': runs} if st.get('runs') else {})}


def _app_step(st):
    """True when this live step shows screens of the app rather than authored designs."""
    live = st.get('live') or {}
    return is_app_pane(live) or any(is_app_pane(v) for v in st.get('variants') or [])


def _live_words(st):
    """The yes/no button words for a live step (see the WHY where _live_step uses it)."""
    built = _app_step(st) and not st.get('variants')
    return {'yes': st.get('yes') or ('Yes, keep it' if built else ''),
            'no': st.get('no') or ('No, revert it' if built else '')}


def _live_step(spec, st):
    """Panes onto the RUNNING app instead of pictures. One pane for a try-this, one per
    variant for a pick-one — the question shape is the existing one, only the picture is new.

    `url` is both the pane's address and its pop-out link: "open on its own" is this same
    candidate in a new tab, which is room and quiet, not a different rendering."""
    live = st['live']
    # First paint; every later theme change goes by message, not by reload. spec['themes'][0] is
    # the theme the app itself is on by the time build runs (spec.apply_live_theme reorders the
    # list before this), so a live pane boots the app in Destin's own theme too.
    theme = spec['themes'][0]
    # A pane names either an authored candidate or a screen of the app; `_pane_id` is whichever
    # of the three it named, so a one-pane step still has a stable id for the answers file.
    def _pane_id(d):
        return d.get('candidate') or d.get('app') or d.get('view')
    if st.get('variants'):
        panes = [{'id': v['id'], 'label': v['label'], 'summary': v['summary'],
                  'measured': v.get('measured', ''), 'risk': v.get('risk', ''),
                  'url': pane_url(spec, live, v, theme)} for v in st['variants']]
    else:
        panes = [{'id': _pane_id(live), 'label': '', 'summary': '', 'measured': '', 'risk': '',
                  'url': pane_url(spec, live, live, theme)}]
    return {
        'id': st['id'], 'kind': 'live',
        # `kind` is spent on where the picture comes from, so the QUESTION shape rides
        # separately: `variants` in the spec still means pick-one, their absence still means
        # yes/no. Without this the page falls through to the approve branch and a pick-one
        # renders Yes/No buttons over panes nobody can choose between.
        'shape': 'choice' if st.get('variants') else 'approve',
        'surface': st['surface'], 'path': st['path'],
        # WHY: a live stage can scroll independently of a pane; put optional
        # per-step operating instructions above the panes, not below them.
        'hint': st.get('hint', ''),
        'headline': st['headline'], 'changed': st.get('changed', ''), 'measured': st.get('measured', ''),
        'notice': st.get('notice', ''), 'risk': st.get('risk', ''),
        # WHY these ride along (2026-09-10): a live pane has no `runs`, so page.js's default
        # falls to "Yes, build it" — the BRIEF wording, on a pane of the thing already built
        # and running in front of him. `_words_step` has always passed these through; a live
        # step silently dropped them, so the spec could ask for the right words and be ignored.
        # 2026-09-11: passing them through was not enough — a spec that named no words still
        # got the brief wording on a yes/no pane of the app itself. A screen of the app is the
        # worktree's own build, so its default is keep / revert. An authored candidate is a
        # sketch of something not built, so it keeps page.js's default.
        **_live_words(st),
        'panes': panes,
        # A whole screen of the app needs room; an authored candidate is sized by the registry.
        'width': live.get('paneWidth', APP_PANE_WIDTH if _app_step(st) else pane_width(spec)),
        # An authored candidate reports its own height back to the page; a whole screen of the
        # app does not, so without a default it fell back to the 160px "pane never reported"
        # floor and showed the top inch of the app (seen 2026-09-06).
        'height': live.get('height') or (APP_PANE_HEIGHT if _app_step(st) else None),
        # ONE screen of the app takes the whole stage — width and height — so it can be used
        # rather than scrolled. Destin, 2026-09-06: "better fitted in the window so I can use
        # the whole thing without scrolling." A ROW of panes is a comparison and keeps its
        # declared size; only a single screen fills. A declared size still wins.
        **({'fill': True} if _app_step(st) and len(panes) == 1
           and not live.get('paneWidth') and not live.get('height') else {}),
        **({'themes': list(st['themes'])} if st.get('themes') else {}),
    }


def _still_step(spec, st, boxes):
    runs = step_runs(spec, st)
    return {
        'id': st['id'], 'surface': st['surface'], 'path': st['path'], 'headline': st['headline'],
        'changed': st['changed'], 'measured': st.get('measured', ''), 'notice': st['notice'], 'risk': st.get('risk', ''),
        'images': {t: {r: f'{spec["images"]}/{image_name(st["crop"], t, r)}' for r in runs} for t in step_themes(spec, st)},
        'boxes': boxes.get(st['id'], {}),
        # Only when the step narrows the deck's list — page.js falls back to DECK.themes otherwise.
        **({'themes': list(st['themes'])} if st.get('themes') else {}),
        # Only when the slide shows fewer captures than the deck holds; page.js falls back to
        # DECK.runs. This is what lets one deck ask "build it?" about one picture and "keep it?"
        # about a pair.
        **({'runs': runs} if st.get('runs') else {}),
        **({'labels': st['labels']} if st.get('labels') else {}),
        # WHY (round 7): what this design reuses from the app, behind a small (i) beside the headline.
        **{k: st[k] for k in ('reuse', 'trail', 'state') if st.get(k)},
        # A NEW state of something built: one picture, but keep-or-remove, not build-or-leave.
        # page.js already prefers a step's own yes/no over its one-picture brief wording, so the
        # words are decided here and the page needed no change (games-social friction, 5).
        # WHY `st.get(...) or`: a step's own yes/no (already validated for length and banned
        # words) used to be silently replaced here — a judging deck asking "Good first try /
        # Needs work" showed "Yes, keep it" instead (guide test, 2026-10-15).
        **({'yes': st.get('yes') or 'Yes, keep it', 'no': st.get('no') or 'No, remove it'} if st.get('new') is True else {}),
    }


def _answer_shape(st):
    """The two shapes that are about HOW he answers rather than what he is looking at, so they
    ride on every kind of slide instead of being folded into one of them.

    `pick: "several"` lets him choose more than one — "A and C, drop B" used to have nowhere to
    go but the note box. `answer: "words"` makes the answer a line he types, so a name or a piece
    of copy is a real answer instead of a pick from options invented in advance. Both asked for
    by Destin, 2026-09-06."""
    d = {}
    if st.get('pick') == 'several':
        d['pick'] = 'several'
    if st.get('answer') == 'words':
        d['answer'] = 'words'
        if st.get('optional'):
            d['optional'] = True
        if st.get('prompt'):
            d['prompt'] = st['prompt']
    return d


def _built(spec):
    """When this deck was built and from which version of the work (Destin, 2026-11-09, rethink
    Q-6: "tracking the date/time and branch/commit a deck was built against"). Stale decks were
    his worst complaint; this lets him — and the session reading the answers — see at a glance
    whether a deck is older than the work it describes. Outside a git folder: the time alone."""
    def git(*args):
        try:
            return subprocess.run(['git', *args], cwd=spec.get('_base') or '.', capture_output=True, text=True, timeout=5).stdout.strip()
        except (OSError, subprocess.SubprocessError):
            return ''
    # WHY `ids` (a growing deck's "New" tags): the next round must know which topics this build showed. The answers file
    # keeps only topics he answered, so the build stamp, which rides into that file, carries the full list. Last key: serve.py
    # finds `at` with a pattern that stops at the first closing brace.
    # WHY `commit` is the FULL hash, `spec_sha256` a fingerprint of the spec file as built, and `spec_dirty` whether it differed from the committed one
    # (code review F1/F2): a deck is usually built and served BEFORE its edits are committed, so the commit alone names an OLDER file than the one he
    # saw. The gate reads the version whose fingerprint matches, never one that merely sits at that commit.
    built = {'at': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
             'branch': git('rev-parse', '--abbrev-ref', 'HEAD'), 'commit': git('rev-parse', 'HEAD')}
    path = os.path.join(spec.get('_base') or '.', (spec.get('_stem') or '') + '.json')
    try:
        with open(path, 'rb') as f:
            raw = f.read()
        built['spec_sha256'] = hashlib.sha256(raw).hexdigest()
        committed = spec_bytes_at_commit(path, built['commit']) if built['commit'] else None
        built['spec_dirty'] = committed is None or hashlib.sha256(committed).hexdigest() != built['spec_sha256']
    except OSError:
        pass
    if is_grows(spec):
        built['ids'] = [st['id'] for st in spec['steps'] if isinstance(st, dict) and not is_page(st) and st.get('id')]
    if is_grows(spec):
        built['pics'] = designs.picture_stamps(spec)
    if designs.started_new(spec):
        built['way'] = designs.WAY   # read back by the next build and the done gate: this deck is held to designs.py
    spec['_last_built'] = built   # review-cards.py build() keeps a copy of the spec as built when it was not committed
    return {'built': built}


def save_as_built(spec):
    """When the spec he is about to see differs from the committed one, keep a copy of it beside the answers (`<stem>.as-built.<fingerprint>.json`),
    so the gate can read exactly what he saw. Tracked like an answers file. Returns the path written, or None."""
    b = spec.get('_last_built') or {}
    if not b.get('spec_dirty') or not b.get('spec_sha256'):
        return None
    src = os.path.join(spec['_base'], spec['_stem'] + '.json')
    dest = os.path.join(spec['_base'], f'{spec["_stem"]}.as-built.{b["spec_sha256"][:12]}.json')
    if not os.path.exists(dest):
        shutil.copyfile(src, dest)
    return dest


def _history(spec):
    """Earlier rounds of this topic and related decks, for the History panel (page.js).

    WHY (Destin, rethink round 2 R-10/R-11, round 4 N-1 "build it next"): every round was a
    new link and the earlier ones were gone from view — what he had already decided on a topic
    could only be found by a session reading files. A deck now names its `earlier` rounds (spec
    files beside it, newest first) and `related` decks; the builder reads each earlier round's
    questions and HIS saved answers into the page, so one link shows the new round first and
    everything he said before behind one button. Read-only: an earlier round is a record."""
    base = spec.get('_base', '')
    rounds = []
    for name in spec.get('earlier') or []:
        path = os.path.join(base, name)
        try:
            with open(path, encoding='utf-8') as f:
                old = json.load(f)
        except (OSError, ValueError):
            continue   # spec.py already refused a missing file; a broken one is simply left out
        ans_path = os.path.splitext(path)[0] + '.answers.json'
        saved = {}
        if os.path.exists(ans_path):
            try:
                with open(ans_path, encoding='utf-8') as f:
                    saved = json.load(f)
            except (OSError, ValueError):
                saved = {}
        answers = saved.get('answers') or {}
        items, page = [], ''
        for st in old.get('steps') or []:
            if not isinstance(st, dict):
                continue
            if 'page' in st:
                page = st['page']
                note = ((saved.get('pageNotes') or {}).get(st.get('id')) or '').strip()
                if note:
                    items.append({'page': page, 'headline': 'About this page', 'answer': '', 'notes': [note]})
                continue
            # WHY shared with growing decks (grows.answer_view): one reading of an answer everywhere.
            answer, notes = answer_view(st, answers.get(st.get('id')) or {})
            items.append({'page': page, 'headline': st.get('headline', st.get('id', '')), 'answer': answer, 'notes': notes})
        general = (saved.get('notes') or '').strip()
        if general:
            items.insert(0, {'page': '', 'headline': 'Notes about anything else', 'answer': '', 'notes': [general]})
        rounds.append({'title': old.get('title', name), 'when': (saved.get('submitted') or '')[:10], 'items': items})
    related = [{'title': r['title'], 'href': r['path'], **({'how': r['how']} if r.get('how') else {})} for r in spec.get('related') or []]
    return {'history': rounds, 'related': related} if rounds or related else {}


def _freeze_source():
    """The text of scripts/shoot/freeze.mjs's FREEZE (an expression that returns a screen as one
    still HTML page when evaluated inside a page). Read by importing the module, so its escapes
    are resolved by JavaScript itself rather than by a pattern of mine."""
    path = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'shoot', 'freeze.mjs')
    r = subprocess.run(['node', '-e', "import(require('url').pathToFileURL(process.argv[1])).then(m=>process.stdout.write(m.FREEZE))", path],
                       capture_output=True, text=True)
    if r.returncode != 0 or not r.stdout.strip():
        raise SpecError(f'could not read the freeze function from {path}: {(r.stderr or "empty").strip()[:300]}')
    return r.stdout


def deck_data(spec, boxes):
    runs = run_names(spec)
    steps = [_live_step(spec, st) if is_live(st)
             else _words_step(spec, st) if is_words(st)
             else _choice_step(spec, st, boxes, step_runs(spec, st)[-1]) if is_choice(st)
             else _decide_step(spec, st, boxes, step_runs(spec, st)) if is_decide(st)
             else _clip_step(spec, st, step_runs(spec, st)) if is_clip(st)
             else _still_step(spec, st, boxes)
             for st in spec['steps'] if not is_page(st)]
    for st, out in zip([x for x in spec['steps'] if not is_page(x)], steps):
        out.update(_answer_shape(st))
        if st.get('alsoChanges'):
            out['alsoChanges'] = list(st['alsoChanges'])   # every kind: page.js draws "Also changes" 
    every = all_themes(spec)
    tree = (spec.get('live') or {}).get('worktree', '')
    base = live_base(spec)
    live = {'live': {
        'base': base,
        'worktree': tree,
        # `command` only means anything when `base` is an EXTERNAL server this deck did not
        # start (an explicit `live.base` — a test's stub, standing in for one) — the deck's
        # own server (the default, relative address) has nothing separate to start; serve.py
        # builds and serves it, and a failure there is a build error, not a stopped process.
        **({'command': f'bash scripts/run-workbench.sh {tree}'} if base else {}),
    }} if has_live(spec) else {}
    # The freeze function itself, shipped only when a step can freeze the running app. WHY here and
    # not copied into page.js: scripts/shoot/freeze.mjs is the ONE definition of "a screen as a
    # still page"; a second copy would drift. One short `node` start, only for such a deck.
    if any(st.get('liveScreen') for st in spec['steps']):
        live['live']['freeze'] = _freeze_source()
    # A question deck is PAGES (design 3.1): `pages` lists the step ids on each, and page.js
    # switches to the scrolling reading column when it is there. Absent for any deck with a
    # picture, which keeps one step per screen — `steps` itself never carries the markers.
    pg = pages(spec)
    paged = {'pages': [{'id': p['id'], 'title': p['title'], 'intro': p['intro'],
                        'steps': [st['id'] for st in p['steps']],
                        # `stage` only on a growing deck: the header's four-part control reads it.
                        **({'stage': p['stage']} if p.get('stage') else {}),
                        # WHY `record`: a page of an earlier stage than the deck is at is the record (read-only, never counted).
                        **({'record': True} if is_grows(spec) and p.get('stage') in STAGES and spec.get('stage') in STAGES
                           and STAGES.index(p['stage']) < STAGES.index(spec['stage']) else {})} for p in pg]} if pg else {}
    # WHY (Destin, round 10): a growing deck has no History button; its earlier rounds live ON each topic.
    grown = {}
    if is_grows(spec):
        gd = step_data(spec)
        # WHY (Destin, 2026-11-18: "It feels like it keeps resetting rows/questions on me with no clear indication of what (if anything)
        # actually changed"): a reopened topic carries what changed since he answered it (and, on a list, the ticks he already gave).
        rdiffs, rwarns = reopen_diff.compute(spec)
        spec['_reopen_warnings'] = rwarns
        for st in steps:
            if st['id'] in gd:
                st['grow'] = gd[st['id']]
                if st['id'] in rdiffs:
                    st['grow']['diff'] = rdiffs[st['id']]
        for st, src in zip(steps, [x for x in spec['steps'] if not is_page(x)]):
            for row, c in zip(st.get('calls') or [], src.get('calls') or []):
                if c.get('approved') and not c.get('dropped'):
                    row['compared'] = designs.compare(spec, c)
        top = designs.overview(spec)
        grown = {'grows': {'round': round_number(spec), 'stages': STAGE_NAMES, 'stage': spec.get('stage'), **({'overview': top} if top else {}),
                           # WHY (Destin, 2026-11-18): a hands-off deck quotes his words on its first page and shows the three earlier stages skipped.
                           **({'hands_off': spec['hands_off']} if isinstance(spec.get('hands_off'), str) and spec['hands_off'].strip() else {})}}
        # WHY (Destin, round 15: "if a full page is new, a big NEW tag next to the title without tags on individual cards"): a page is new
        # when everything on it that is open is new and nothing on it was answered in an earlier round; page.js then tags the heading.
        # Any other page tags only its new topics (st.grow.new).
        steps_by_id = {s_.get('id'): s_ for s_ in steps}
        # WHY (code review F3): his comments that were not answers, and what was done about each, ride on the page they were left on
        # (a note on a step goes to that step's page; the deck-wide note to the first page).
        hv = handled_view(spec)
        for pgd in paged.get('pages', []):
            mine_ = [{**h, 'about': 'the whole deck' if k == 'general' else 'a question here' if k in pgd['steps'] else 'this page'}
                     for k, lst in hv.items() for h in lst if k == pgd['id'] or k in pgd['steps'] or (k == 'general' and pgd is paged['pages'][0])]
            if mine_:
                pgd['handled'] = mine_
        unseen = unseen_pages(spec, step_info(spec))
        for pgd in paged.get('pages', []):
            on = [steps_by_id[i] for i in pgd['steps'] if i in steps_by_id]
            on = [s_ for s_ in on if not s_.get('context')] or on
            if pgd['id'] in unseen:
                pgd['unseen'] = True
            if on and not pgd.get('record') and all((s_.get('grow') or {}).get('new') for s_ in on):
                pgd['new'] = True
    not_app = designs.not_app_pictures(spec)
    return {**live, **paged, **grown, **({'notApp': not_app} if not_app else {}), 'rowPic': ROW_PIC.pattern, **_built(spec), **({} if is_grows(spec) else _history(spec)), 'title': spec['title'], 'tag': (spec.get('tag') or '').strip() or None, 'key': spec['key'], 'runs': runs,
            # Any other run name (`round3`) shows as written unless `labels` names it.
            'runLabels': {**{r: r for r in spec['runs']}, 'before': 'Before', 'after': 'After', 'today': 'Today', **spec.get('labels', {})},
            'themes': spec['themes'], 'themeNames': {t: NICE.get(t, t.replace('-', ' ').title()) for t in every},
            'steps': steps}


def embed_json(obj):
    """JSON safe to sit inside a <script> block. WHY every `<` becomes \\u003c (review 2026-11-10):
    escaping only `</` left `<!--` + `<script` in an answer text to switch the browser into a
    state where the real closing tag no longer ends the block, blanking the deck — and his notes
    are copied into later decks. \\u003c is still plain JSON, so nothing reading it changes."""
    return json.dumps(obj).replace('<', '\\u003c')


def build_page(spec, boxes):
    errors, warnings = validate(spec)
    for st in spec['steps']:
        runs = step_runs(spec, st)
        if is_page(st):
            continue   # a page marker names a page — it has no picture and no answer
        if is_live(st):
            continue   # nothing on disk to check — the pane is a running app; page.js probes the server
        if is_words(st):
            continue   # nothing on disk to check — a question, a statement or a contract has no picture
        if is_clip(st):
            vids, _ = clip_files(spec, st)
            for r in runs:
                if not vids[r] or not os.path.exists(os.path.join(spec['_base'], vids[r])):
                    errors.append(f'{st["id"]}: no recording for {r} ({vids[r]}) — run `scripts/ui-review/record-pair.sh <scene> <before> <after> {os.path.join(spec["images"], "clips")}`')
            continue
        for t in step_themes(spec, st):
            if is_choice(st):
                for v in st['variants']:
                    if not os.path.exists(os.path.join(spec['_base'], spec['images'], image_name(v['crop'], t, runs[-1]))):
                        errors.append(f'{st["id"]}/{v["id"]}: no picture for {t} — see why in that run\'s shoot summary / manifest.json (an old sweep\'s run: coverage.md)')
                    if v.get('highlight') and v['id'] not in (boxes.get(st['id'], {}).get(t) or {}):
                        errors.append(f'{st["id"]}/{v["id"]}: no highlight box for {t} — `crop` could not resolve it (see its output)')
                continue
            for r in runs:
                if not os.path.exists(os.path.join(spec['_base'], spec['images'], image_name(st['crop'], t, r))):
                    errors.append(f'{st["id"]}: no picture for {t}/{r} — run `crop`, and see why in that run\'s shoot summary / manifest.json (an old sweep\'s run: coverage.md)')
            have = boxes.get(st['id'], {}).get(t) or {}
            # A close-up region or a composite of several screens on a ONE-picture slide is
            # already the focus: no box is drawn and none is owed (crops.py draws none either).
            # WHY: such a slide was refused here although validate() let it through, so a
            # "new state" slide of a cropped pane needed a meaningless hand-placed box.
            focus = len(runs) == 1 and 'highlight' not in st and is_focus_crop(st['crop'])
            if not focus and not all(r in have for r in runs):
                errors.append(f'{st["id"]}: no highlight box for {t} — `crop` could not resolve it (see its output)')
    if errors:
        raise SpecError('\n'.join(errors))

    def read(name):
        with open(os.path.join(HERE, name)) as f:
            return f.read()
    page = read('page.html.tmpl')
    page = page.replace('/*TOKENS*/', tokens_css(theme_tokens(all_themes(spec)))).replace('/*CSS*/', read('page.css')).replace('/*JS*/', read('page.js'))
    # `</` inside the JSON would end the <script>; escaping it keeps the JSON valid.
    # Fix: first paint was always Midnight regardless of the spec's own theme order — the template
    # hardcoded data-theme="midnight" on <html>, so any deck whose first theme isn't Midnight flashed
    # the wrong palette before page.js's render() ran. Substitute the spec's actual first theme.
    page = page.replace('__TITLE__', html.escape(spec['title'])).replace('__THEME__', html.escape(spec['themes'][0]))
    page = page.replace('__DECK__', embed_json(deck_data(spec, boxes)))
    return page, warnings + list(spec.get('_reopen_warnings') or [])
