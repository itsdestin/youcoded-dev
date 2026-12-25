# scripts/ui-review/deck/importer.py
"""Bring a feature's older, separate decks' answers into its growing deck (`review-cards.py import-earlier`).

WHY (Destin approved 2026-12-13, "A growing deck brings in your answers from a feature's older separate decks"; the Dec 3 audit found a
feature that moved to a growing deck started empty after ~30 earlier decks, and he had to write "again" and "I thought we had previously
established"): every topic he answered in an older deck becomes an answered topic of the growing deck, shown under "Previously answered"
with his answer and his words, so nothing he settled is asked again. Each older deck gets one page of its own, placed first.

Old cards are carried as plain statements (title, what was proposed, his answer and notes): pictures and old step kinds do not carry over,
which is why the answer and every note he wrote are kept word for word."""
import glob
import json
import os

from .grows import answer_view, real


def _submitted_answers(spec_path):
    """[(label, answers)] for each submitted answers file of one old deck, oldest first."""
    stem = os.path.splitext(spec_path)[0]
    files = glob.glob(glob.escape(stem) + '.answers.json') + glob.glob(glob.escape(stem) + '.answers.*.json')
    out = []
    for p in files:
        try:
            with open(p, encoding='utf-8') as f:
                saved = json.load(f)
        except (OSError, ValueError):
            continue
        if isinstance(saved, dict) and saved.get('submitted') and isinstance(saved.get('answers'), dict):
            out.append((saved['submitted'], saved['answers']))
    out.sort(key=lambda x: x[0])
    return out


def _clip_words(text, n):
    w = str(text or '').split()
    return ' '.join(w[:n]) + ('…' if len(w) > n else '')


def import_earlier(growing_path, old_paths):
    """Adds one answered page per old deck to the growing spec at `growing_path` (written in place). -> list of plain report lines."""
    with open(growing_path, encoding='utf-8') as f:
        spec = json.load(f)
    if spec.get('grows') is not True:
        raise ValueError(f'{growing_path} is not a deck that grows ("grows": true)')
    steps = spec.setdefault('steps', [])
    ids = {s.get('id') for s in steps if isinstance(s, dict)}
    pages = [s for s in steps if isinstance(s, dict) and 'page' in s]
    first_stage = pages[0].get('stage') if pages else spec.get('stage')
    done = {s.get('imported_from') for s in pages if s.get('imported_from')}
    report, new_steps, k = [], [], 1
    for old_path in old_paths:
        rel = os.path.relpath(os.path.abspath(old_path), os.path.dirname(os.path.abspath(growing_path)))
        if rel in done:
            report.append(f'{rel}: already brought in; skipped')
            continue
        with open(old_path, encoding='utf-8') as f:
            old = json.load(f)
        rounds = _submitted_answers(old_path)
        if not rounds:
            report.append(f'{rel}: no submitted answers beside it; nothing to bring in')
            continue
        while f'e{k}-P' in ids:
            k += 1
        prefix = f'e{k}'
        ids.add(f'{prefix}-P')
        title = str(old.get('title') or os.path.basename(old_path))
        carried = []
        for st in old.get('steps') or []:
            if not isinstance(st, dict) or 'page' in st or not st.get('id'):
                continue
            given = [(when, a[st['id']]) for when, a in rounds if real(a.get(st['id']))]
            if not given:
                continue
            when, a = given[-1]   # his latest word on it
            answer, notes = answer_view(st, a)
            if not answer and (a.get('text') or '').strip():
                answer = 'Typed an answer'
            new_id = f'{prefix}-{st["id"]}'
            ids.add(new_id)
            carried.append({
                'id': new_id, 'words': True,
                'surface': st.get('surface') or title, 'path': st.get('path') or 'An earlier deck',
                'headline': _clip_words(st.get('headline') or st['id'], 25),
                'changed': _clip_words(st.get('proposal') or st.get('changed') or st.get('today') or st.get('headline') or '', 60) or 'From an earlier deck.',
                'notice': _clip_words(st.get('notice') or st.get('problem') or f'From the earlier deck "{title}".', 60),
                'answered': {'round': f'{title}, {when[:10]}', 'answer': answer or 'Answered', 'notes': notes}})
        if not carried:
            report.append(f'{rel}: no answered topics; nothing to bring in')
            continue
        new_steps.append({'id': f'{prefix}-P', 'page': _clip_words(f'Decided in an earlier deck: {title}', 14),
                          'intro': 'What you already answered in an earlier, separate deck, so you are not asked again.',
                          'stage': first_stage, 'imported_from': rel})
        new_steps.extend(carried)
        report.append(f'{rel}: brought in {len(carried)} answered topics as page "{prefix}-P"')
    spec['steps'] = new_steps + steps
    with open(growing_path, 'w', encoding='utf-8') as f:
        json.dump(spec, f, indent=1, ensure_ascii=False)
        f.write('\n')
    return report
