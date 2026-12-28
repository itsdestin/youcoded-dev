"""A pick between pictures inside a growing deck, and the small label every picture carries.

Kept in its own file so the two features (Destin, review-deck rethink) read in one place.
"""

SHOWS = ('today', 'proposed', 'built', 'mistake')
SHOWS_NAMES = {'today': 'Today', 'proposed': 'Proposed', 'built': 'Built', 'mistake': 'Mistake'}


def fold_choices(spec):
    """A growing deck's pick between pictures. WHY (Destin: a session had to make a separate deck because a "pick one picture"
    slide was refused inside a growing deck): on a growing deck a words step may carry `variants` (id, label, summary, `picture`,
    `shows`), the same shape a Choice slide uses minus the capture folders. It is turned here into the written-options question the
    deck already draws, answers, counts, reopens and shows once answered (pictures on each option card), plus `none: true`, which
    adds the "None of these" button a Choice slide has. Everything downstream (page bars, the finish dialog, summaries, reopen and
    resolved bookkeeping) therefore treats it exactly like any other open question. Only a growing deck is touched."""
    if spec.get('grows') is not True:
        return spec
    for st in spec.get('steps') or []:
        if isinstance(st, dict) and st.get('words') is True and isinstance(st.get('variants'), list) and 'options' not in st:
            st['options'] = [dict(v) if isinstance(v, dict) else v for v in st.pop('variants')]
            st['none'] = True
            st['pick_picture'] = True   # every option must carry its picture (checked in label_errors)
    return spec


def _check_shows(where, x, errors):
    v = x.get('shows')
    if v is not None and v not in SHOWS:
        errors.append(f'{where}: shows is "today" (the app as it is), "proposed" (not built yet), "built" (the finished screen) or "mistake" (what must not be copied)')


def label_errors(spec):
    """Every picture says what it shows: today / proposed / built. A value that is not one of the three is refused anywhere; a picture
    with no value is refused on an OPEN topic of a growing deck only (answered or older topics are exempt so old decks still build).
    A row with a `before` and a `picture` defaults to today / built."""
    from .grows import step_info, is_grows
    errors = []
    info = step_info(spec) if is_grows(spec) else {}
    for st in spec.get('steps') or []:
        if not isinstance(st, dict) or 'page' in st:
            continue
        sid = st.get('id')
        open_ = is_grows(spec) and not (info.get(sid) or {}).get('answered') and not isinstance(st.get('answered'), (dict, list))
        things = [(sid, st)] + [(f'{sid}/{o.get("id")}', o) for o in st.get('options') or [] if isinstance(o, dict)]
        if st.get('pick_picture'):
            for o in st.get('options') or []:
                if isinstance(o, dict) and not o.get('picture') and not o.get('screens'):
                    errors.append(f'{sid}/{o.get("id")}: a pick between pictures needs a picture on every variant ("picture": a file beside the spec, or "screens" for several)')
        for where, x in things:
            _check_shows(where, x, errors)
            if open_ and x.get('picture') and not x.get('shows'):
                errors.append(f'{where}: picture has no "shows"; label it "today" (the app as it is), "proposed" (not built yet) or "built" (the finished screen)')
        for c in st.get('calls') or []:
            if not isinstance(c, dict):
                continue
            where = f'{sid}/{c.get("id")}'
            _check_shows(where, c, errors)
            if c.get('before_shows') is not None and c['before_shows'] not in SHOWS:
                errors.append(f'{where}: before_shows is "today", "proposed" or "built"')
            if open_ and c.get('picture') and not c.get('before') and not c.get('shows'):
                errors.append(f'{where}: picture has no "shows"; label it "today", "proposed" or "built" (a row with both "before" and "picture" is labelled Today and Built on its own)')
    return errors
