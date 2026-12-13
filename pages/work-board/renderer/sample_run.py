#!/usr/bin/env python3
"""Makes a small, pretend what-changed run (a handful of real screens, invented differences) so the Screens tab's
Keep / Not this buttons can be built, tested and photographed without a 100-minute photo run.
WHY (Destin, 2026-12-13): the tab's new buttons are UI he will see; a real run needs both releases photographed. The
pictures come from thumbs/ (real pictures of the screens); the "before" side is an altered copy, and the listed
differences are invented. Never use it as evidence about the app.
Usage: python3 sample_run.py <out folder>
"""
import json, os, sys
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(sys.argv[1])
THEMES = ['youcoded', 'halftone-dimension']
SCALE = 1.5
# (screen, kind): changed screens carry one invented change; one is new; one failed; the rest are the same
PLAN = [
    ('chat/commands', 'text', 'Run a command', 'Run a slash command'),
    ('chat/context', 'text', 'Context', 'Context left'),
    ('chat/close-session', 'added', None, 'Save a note'),
    ('chat/close-session#note', 'added', None, 'Save a note'),
    ('chat/close-session#phone', 'added', None, 'Save a note'),
    ('app/unsaved-before-quit', 'text', 'Quit anyway', 'Quit without saving'),
    ('app/unsaved-before-quit#rows', 'new', None, None),
    ('chat/announcement', 'failed', None, None),
    ('app/unsaved-before-quit#short', 'same', None, None),
]

def thumb(n):
    return os.path.join(HERE, 'thumbs', n.replace('/', '__') + '.jpg')

def main():
    screens, mans = [], {'before': [], 'after': []}
    for name, kind, old, new in PLAN:
        for theme in THEMES:
            f = name.replace('/', '__')
            rec = dict(name=name, theme=theme, scale=SCALE)
            if kind == 'failed':
                rec.update(status='failed', reason='after side: the picture was not taken (timed out)'); screens.append(rec); continue
            src = Image.open(thumb(name)).convert('RGB').resize((1440 * 1, 900))
            big = src.resize((round(1440 * SCALE), round(900 * SCALE)))
            for side in ('before', 'after'):
                if side == 'before' and kind == 'new': continue
                d = os.path.join(OUT, side, *name.split('/')); os.makedirs(d, exist_ok=True)
                im = big.copy()
                if side == 'before' and kind != 'same':  # the invented difference: a coloured band where the words were
                    ImageDraw.Draw(im).rectangle([500 * SCALE, 380 * SCALE, 900 * SCALE, 430 * SCALE], fill=(120, 120, 120))
                p = os.path.join(d, theme + '.png'); im.save(p)
                mans[side].append(dict(name=name, theme=theme, ok=True, file=p, scale=SCALE, panel=None))
            box = dict(x=500, y=380, w=400, h=50)
            ch = []
            if kind == 'text': ch = [dict(kind='text', role='button', name=old, oldText=old, newText=new, words=[dict(old=old, new=new)], side='after', box=box)]
            if kind == 'added': ch = [dict(kind='added', role='button', name=new, newText=new, side='after', box=box)]
            rec.update(status={'text': 'changed', 'added': 'changed', 'new': 'new', 'same': 'unchanged'}[kind], changes=ch,
                       before=None if kind == 'new' else f'before/{name}/{theme}.png', after=f'after/{name}/{theme}.png')
            if kind == 'new': rec['whatsNew'] = 'A list of the files it will lose, so you can see what is at stake before you quit.'
            screens.append(rec)
    for side in mans:
        os.makedirs(os.path.join(OUT, side), exist_ok=True)
        json.dump(mans[side], open(os.path.join(OUT, side, 'manifest.json'), 'w'))
    json.dump(dict(before=dict(label='v1.3.3', commit='aaa1111'), after=dict(label='master', commit='bbb2222'),
                   generatedAt='2026-12-13T12:00:00Z', themes=THEMES, screens=screens), open(os.path.join(OUT, 'changes.json'), 'w'))
    json.dump(dict(before=dict(label='v1.3.3', commit='aaa1111'), after=dict(label='master', commit='bbb2222')), open(os.path.join(OUT, 'run.json'), 'w'))
    print('sample run →', OUT)

if __name__ == '__main__': main()
