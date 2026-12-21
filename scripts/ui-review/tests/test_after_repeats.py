"""Destin, 2026-12-13, on an after-build deck: "i shouldnt be wasting time re-confirming things i already confirmed. the after-build should focus
primarily on things i havent yet seen/approved/tested in the earlier deck rounds or things that changed mid-build". A row he ticked before the build,
unchanged since and with no new picture, is marked approved_before (the page folds it shut and carries his tick); anything else stays open."""
import hashlib
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from deck.spec import load_spec      # noqa: E402


def lst(i, rows):
    return {'id': i, 'words': True, 'surface': 'S', 'path': 'P', 'headline': 'What you asked for', 'calls': rows}


def row(i, words, **kw):
    return {'id': i, 'call': words, 'why': 'Because.', **kw}


class AfterRepeats(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()

    def deck(self, steps, stage):
        return {'title': 'D', 'key': 'd', 'out': 'd.html', 'themes': ['midnight'], 'grows': True, 'tag': 'f', 'stage': stage, 'steps': steps}

    def load(self, spec):
        p = os.path.join(self.tmp, 'd.json')
        with open(p, 'w') as f:
            json.dump(spec, f)
        return {s['id']: s for s in load_spec(p)['steps']}

    def test_only_what_he_has_not_approved_stays_open(self):
        before = [{'id': 'PB', 'page': 'Before', 'intro': 'x', 'stage': 'before'},
                  lst('WB', [row('a', 'Pictures in any chat.'), row('b', 'A spending limit.'), row('c', 'Files in a folder.'), row('d', 'A screen.', picture='old.png')])]
        raw = json.dumps(self.deck(before, 'before')).encode()
        sha = hashlib.sha256(raw).hexdigest()
        open(os.path.join(self.tmp, f'd.as-built.{sha[:12]}.json'), 'wb').write(raw)
        json.dump({'deck': 'd', 'submitted': '2026-12-01T10:00:00Z', 'built': {'at': 'x', 'spec_sha256': sha},
                   'answers': {'WB': {'v': 'other', 'ok': {'a': True, 'b': True, 'd': True}, 'changes': {'c': 'a different folder'}}}},
                  open(os.path.join(self.tmp, 'd.answers.20261201.json'), 'w'))
        after = before + [{'id': 'PA', 'page': 'After', 'intro': 'x', 'stage': 'after'},
                          lst('WA', [row('a', 'Pictures in any chat.', **{'from': 'WB/a'}),          # same words, ticked: folds
                                     row('b', 'A spending limit, per chat.', **{'from': 'WB/b'}),    # words changed mid-build: open
                                     row('c', 'Files in a folder.', **{'from': 'WB/c'}),             # he asked for a change: open
                                     row('d', 'A screen.', picture='built.png'),                     # a new picture of the built screen: open
                                     row('e', 'Something new.')])]                                   # never seen: open
        by = self.load(self.deck(after, 'after'))
        flags = {c['id']: bool(c.get('approved_before')) for c in by['WA']['calls']}
        self.assertEqual(flags, {'a': True, 'b': False, 'c': False, 'd': False, 'e': False})

    def test_nothing_is_marked_before_the_build(self):
        steps = [{'id': 'PB', 'page': 'Before', 'intro': 'x', 'stage': 'before'}, lst('WB', [row('a', 'Pictures in any chat.')])]
        by = self.load(self.deck(steps, 'before'))
        self.assertFalse(any(c.get('approved_before') for c in by['WB']['calls']))


if __name__ == '__main__':
    unittest.main()
