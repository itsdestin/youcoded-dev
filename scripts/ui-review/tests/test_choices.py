"""A pick between pictures inside a growing deck, and the small label every picture carries (review-deck rethink)."""
import json
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from deck.build import deck_data                                   # noqa: E402
from deck.grows import step_info                                   # noqa: E402
from deck.serve import summary                                     # noqa: E402
from deck.spec import load_spec, validate                          # noqa: E402
from test_grows import base_spec, put, shot, answers, question     # noqa: E402


def variants(**over):
    return [{'id': 'a', 'label': 'Hover', 'summary': 'Shown on hover.', 'picture': 'a.png', 'shows': 'proposed', **over},
            {'id': 'b', 'label': 'Always', 'summary': 'Always shown.', 'picture': 'b.png', 'shows': 'proposed'}]


def pick(i='Q-9', **kw):
    q = {'id': i, 'words': True, 'surface': 'Chat', 'path': 'Header', 'headline': 'Which look?', 'today': 'Plain today.',
         'problem': 'Hard to see.', 'proposal': 'Make it clearer.', 'variants': variants(), **kw}
    return q


class Choices(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        for n in ('a.png', 'b.png', 'c.png'):
            shot(os.path.join(self.tmp, n))

    def spec(self, step=None, **over):
        s = base_spec(**over)
        s['steps'].append(step or pick())
        return load_spec(put(self.tmp, s))

    def errors(self, step=None, **over):
        return validate(self.spec(step, **over))[0]

    def has(self, errs, text):
        self.assertTrue(any(text in e for e in errs), errs)

    # ITEM 1: refused before ("grows: a deck that grows is a question deck"), now allowed.
    def test_a_pick_between_pictures_builds_inside_a_growing_deck(self):
        self.assertEqual(self.errors(), [])

    def test_it_becomes_the_question_the_deck_already_draws_plus_none_of_these(self):
        d = deck_data(self.spec(), {})
        st = next(s for s in d['steps'] if s['id'] == 'Q-9')
        self.assertEqual(st['kind'], 'decide')
        self.assertEqual([o['picture'] for o in st['options']], ['a.png', 'b.png'])
        self.assertTrue(st['none'])
        self.assertEqual([o['shows'] for o in st['options']], ['proposed', 'proposed'])

    def test_every_variant_needs_its_picture(self):
        st = pick(variants=[{'id': 'a', 'label': 'Hover', 'summary': 'x', 'shows': 'proposed'},
                            {'id': 'b', 'label': 'Always', 'summary': 'y', 'picture': 'b.png', 'shows': 'proposed'}])
        self.has(self.errors(st), 'needs a picture on every variant')

    def test_a_missing_picture_file_is_refused(self):
        self.has(self.errors(pick(variants=variants(picture='nope.png'))), 'does not exist')

    def test_it_counts_as_an_open_topic_and_none_of_these_reads_plainly(self):
        spec = self.spec()
        self.assertFalse(step_info(spec)['Q-9']['answered'])
        answers(self.tmp, 'r1', {'Q-9': {'v': 'no', 'note': 'neither'}})
        info = step_info(load_spec(os.path.join(self.tmp, 'grow.json')))['Q-9']
        self.assertTrue(info['answered'])
        self.assertEqual(info['answer'], 'None of these')

    def test_the_summary_says_none_for_none_of_these(self):
        spec = self.spec()
        text = summary(spec, {'answers': {'Q-9': {'v': 'no'}}})
        self.assertIn('Q-9 none', text)

    def test_a_crop_based_choice_slide_is_still_refused_with_the_new_way_named(self):
        s = base_spec()
        s['steps'].append({'id': 'C-1', 'surface': 'x', 'path': 'y', 'crop': 'c', 'headline': 'h', 'variants': variants()})
        s['images'] = 'images/grow'
        s['runs'] = {'today': self.tmp}
        errs = validate(load_spec(put(self.tmp, s)))[0]
        self.has(errs, '"words": true and "variants"')

    def test_a_deck_that_does_not_grow_does_not_accept_it(self):
        s = base_spec(); s['grows'] = False; s['steps'].append(pick())
        errs = validate(load_spec(put(self.tmp, s)))[0]
        self.has(errs, 'a words step has no variants')

    # ITEM 8: every picture says what it shows.
    def test_an_open_topics_picture_without_shows_is_refused(self):
        self.has(self.errors(pick(variants=variants(shows=None))), 'has no "shows"')
        q = question('Q-8', 'One picture?', picture='a.png')
        self.has(self.errors(q), 'has no "shows"')

    def test_the_label_must_be_one_of_the_three(self):
        self.has(self.errors(pick(variants=variants(shows='soon'))), 'shows is "today"')

    def test_a_row_picture_needs_shows_unless_it_is_a_before_after_pair(self):
        def row(**kw):
            return {'id': 'K-9', 'words': True, 'surface': 'x', 'path': 'y', 'headline': 'Changes',
                    'calls': [{'id': 'r1', 'call': 'Moved', 'why': 'Beside the box.', **kw}]}
        self.has(self.errors(row(picture='a.png')), 'has no "shows"')
        self.assertEqual(self.errors(row(picture='a.png', shows='built')), [])
        self.assertEqual(self.errors(row(picture='a.png', shows='mistake')), [])
        self.assertEqual(self.errors(row(picture='a.png', before='b.png')), [])

    def test_an_answered_topics_old_picture_is_exempt(self):
        q = question('Q-8', 'One picture?', picture='a.png', answered=[{'round': 'Round 1', 'given': {'v': 'yes'}}])
        self.assertEqual(self.errors(q), [])


if __name__ == '__main__':
    unittest.main()
