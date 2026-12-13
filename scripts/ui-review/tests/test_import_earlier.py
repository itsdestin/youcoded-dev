"""`review-cards.py import-earlier`: a feature's older separate decks' answers become answered topics of its growing deck.
Source: Destin approved 2026-12-13 "A growing deck brings in your answers from a feature's older separate decks" (he had to write "again"
and "I thought we had previously established" when a growing deck started empty)."""
import json
import os
import subprocess
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from deck.spec import load_spec, validate           # noqa: E402
from deck.grows import step_info                    # noqa: E402

CLI = os.path.join(os.path.dirname(HERE), 'review-cards.py')


class ImportEarlier(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.tmp, 'earlier-rounds'))
        self.grow = os.path.join(self.tmp, 'f.json')
        json.dump({'title': 'F', 'key': 'f', 'out': 'f.html', 'themes': ['midnight'], 'grows': True, 'tag': 'feature', 'stage': 'understanding',
                   'steps': [{'id': 'P-1', 'page': 'Now', 'intro': 'Judge.', 'stage': 'understanding'},
                             {'id': 'S-1', 'words': True, 'surface': 'S', 'path': 'P', 'headline': 'It holds', 'changed': 'c', 'notice': 'n'}]},
                  open(self.grow, 'w'))
        old = os.path.join(self.tmp, 'earlier-rounds', 'f.round2.json')
        json.dump({'title': 'Old round', 'key': 'f2', 'out': 'f2.html', 'steps': [
            {'id': 'Q-1', 'words': True, 'surface': 'S', 'path': 'P', 'headline': 'Which list?', 'today': 't', 'problem': 'p', 'proposal': 'Use a list.',
             'options': [{'id': 'a', 'label': 'A list', 'pros': ['x']}, {'id': 'b', 'label': 'A grid', 'pros': ['y']}]},
            {'id': 'Q-2', 'words': True, 'surface': 'S', 'path': 'P', 'headline': 'Never answered', 'today': 't', 'problem': 'p', 'proposal': 'x'}]},
            open(old, 'w'))
        json.dump({'deck': 'f2', 'submitted': '2026-10-01T10:00:00Z', 'answers': {'Q-1': {'v': 'pick', 'pick': 'b', 'note': 'filterable and sortable'}}},
                  open(os.path.join(self.tmp, 'earlier-rounds', 'f.round2.answers.json'), 'w'))
        self.old = old

    def run_cli(self, *args):
        return subprocess.run([sys.executable, CLI, 'import-earlier', self.grow, *args], capture_output=True, text=True)

    def test_answered_topics_come_in_answered_with_his_words_and_it_builds(self):
        r = self.run_cli(self.old)
        self.assertEqual(r.returncode, 0, r.stderr)
        spec = load_spec(self.grow)
        self.assertEqual(validate(spec)[0], [])
        ids = [s['id'] for s in spec['steps']]
        self.assertEqual(ids[:2], ['e1-P', 'e1-Q-1'])           # the old deck's page comes first; the unanswered topic stays behind
        self.assertNotIn('e1-Q-2', ids)
        q = spec['steps'][1]
        self.assertEqual(q['answered']['answer'], 'A grid')
        self.assertIn('filterable and sortable', ' '.join(q['answered']['notes']))
        self.assertTrue(step_info(spec)['e1-Q-1']['answered'])  # shown under Previously answered, never asked again

    def test_running_it_twice_skips_a_deck_already_brought_in(self):
        self.run_cli(self.old)
        r = self.run_cli(self.old)
        self.assertIn('already brought in', r.stdout)
        self.assertEqual(sum(1 for s in json.load(open(self.grow))['steps'] if s.get('page')), 2)


if __name__ == '__main__':
    unittest.main()
