"""Round 18 (Destin, 2026-12-13) builder checks on a growing deck:
- a typed answer is tracked like a note ("Written answers are tracked like notes");
- a reopened topic must have changed ("resetting questions and asking me the same thing across multiple rounds for no real reason");
- each stage holds its own kind of open topic (he picked "Refuse misplaced items");
- the deck moves on only when the stage is finished (he picked "Refuse until finished").
"""
import hashlib
import json
import os
import sys
import tempfile
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from deck.spec import load_spec, validate      # noqa: E402


def q(i, headline='Which way?', **kw):
    return {'id': i, 'words': True, 'surface': 'S', 'path': 'P', 'headline': headline, 'today': 'It is one way.', 'problem': 'That is slow.',
            'proposal': 'Do it the other way.', 'options': [{'id': 'a', 'label': 'First', 'pros': ['Quick.']}, {'id': 'b', 'label': 'Second', 'pros': ['Rich.']}], **kw}


def typed(i, **kw):
    return {'id': i, 'words': True, 'surface': 'S', 'path': 'P', 'headline': 'How do you picture it?', 'today': 'Nothing yet.', 'problem': 'I do not know.',
            'proposal': 'Tell me.', 'answer': 'words', **kw}


def page(i, stage):
    return {'id': i, 'page': f'A {stage} page', 'intro': 'Answer these.', 'stage': stage}


def deck(steps, stage='design'):
    return {'title': 'D', 'key': 'd', 'out': 'd.html', 'themes': ['midnight'], 'grows': True, 'tag': 'feature', 'stage': stage, 'steps': steps}


class Round18(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()

    def answered(self, spec, answers):
        """The deck as he saw it (an as-built copy, so the build can find it) and his submitted answers to it."""
        raw = json.dumps(spec).encode()
        sha = hashlib.sha256(raw).hexdigest()
        with open(os.path.join(self.tmp, f'd.as-built.{sha[:12]}.json'), 'wb') as f:
            f.write(raw)
        with open(os.path.join(self.tmp, 'd.answers.20261201.json'), 'w') as f:
            json.dump({'deck': 'd', 'submitted': '2026-12-01T10:00:00Z', 'built': {'at': '2026-12-01T09:00:00Z', 'spec_sha256': sha}, 'answers': answers}, f)

    def errors(self, spec):
        p = os.path.join(self.tmp, 'd.json')
        with open(p, 'w') as f:
            json.dump(spec, f)
        return validate(load_spec(p))[0]

    def has(self, errs, text):
        self.assertTrue(any(text in e for e in errs), errs)

    # ── written answers ──
    def test_a_typed_answer_needs_a_line_saying_what_was_done(self):
        steps = [page('P-1', 'understanding'), typed('Q-1')]
        self.answered(deck(steps, 'understanding'), {'Q-1': {'v': 'wrote', 'text': 'filterable and sortable'}})
        self.has(self.errors(deck(steps, 'understanding')), 'Q-1: his round 1 answer')
        ok = [page('P-1', 'understanding'), typed('Q-1', resolved='Filtering and sorting are in the next drawings.')]
        self.assertEqual(self.errors(deck(ok, 'understanding')), [])

    # ── re-asking with nothing changed ──
    def test_a_reopened_topic_with_nothing_changed_is_refused(self):
        old = [page('P-1', 'design'), q('Q-1', late='x')]
        self.answered(deck(old), {'Q-1': {'v': 'pick', 'pick': 'a', 'note': 'not quite'}})
        same = [page('P-1', 'design'), q('Q-1', late='x', reopened='You said not quite.')]
        self.has(self.errors(deck(same)), 'nothing on it changed')
        changed = [page('P-1', 'design'), q('Q-1', late='x', reopened='You said not quite.', proposal='A new way that answers your note.')]
        self.assertEqual(self.errors(deck(changed)), [])
        reframed = [page('P-1', 'design'), q('Q-1', late='x', reopened='You said not quite.', reframed='Clearer title.')]
        self.assertEqual([e for e in self.errors(deck(reframed)) if 'nothing on it changed' in e], [])

    # ── a late question is tagged on the page ──
    def test_a_late_question_carries_its_reason_to_the_page(self):
        p = os.path.join(self.tmp, 'd.json')
        with open(p, 'w') as f:
            json.dump(deck([page('P-1', 'design'), q('Q-1', late='Came up while drawing the menu.')]), f)
        from deck.grows import step_data
        self.assertEqual(step_data(load_spec(p))['Q-1'].get('late'), 'Came up while drawing the menu.')

    # ── each stage holds its own kind of topic ──
    def test_a_words_only_pick_on_a_design_page_needs_pictures_or_late(self):
        self.has(self.errors(deck([page('P-1', 'design'), q('Q-1')])), 'is a Design question with no picture')
        self.assertEqual(self.errors(deck([page('P-1', 'design'), q('Q-1', late='It came up while drawing.')])), [])

    def test_a_pick_on_a_before_build_page_needs_late(self):
        self.has(self.errors(deck([page('P-1', 'before'), q('Q-1')], 'before')), 'on a Before build page')

    def test_a_drawing_choice_on_an_understanding_page_is_refused(self):
        steps = [page('P-1', 'understanding'), q('Q-1', options=[{'id': 'a', 'label': 'A', 'pros': ['x'], 'picture': 'a.png'},
                                                                {'id': 'b', 'label': 'B', 'pros': ['y'], 'picture': 'b.png'}])]
        self.has(self.errors(deck(steps, 'understanding')), 'on an Understanding page')

    def test_an_empty_late_line_is_refused(self):
        self.has(self.errors(deck([page('P-1', 'design'), q('Q-1', late=' ')])), 'late is one plain line')

    # ── the deck moves on only when the stage is finished ──
    def test_moving_on_with_an_open_topic_is_refused_even_if_it_was_moved(self):
        old = [page('P-1', 'understanding'), q('Q-1'), q('Q-2')]
        self.answered(deck(old, 'understanding'), {'Q-1': {'v': 'pick', 'pick': 'a'}})
        moved = [page('P-1', 'understanding'), q('Q-1'), page('P-2', 'design'), q('Q-2', late='x')]
        self.has(self.errors(deck(moved, 'design')), 'Q-2: the deck moved from Understanding to Design')
        stay = deck(old, 'understanding')
        self.assertEqual([e for e in self.errors(stay) if 'the deck moved' in e], [])


if __name__ == '__main__':
    unittest.main()
