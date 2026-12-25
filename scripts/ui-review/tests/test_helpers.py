"""A design shows the finished screens it was matched to, and a separate helper went over its words (deck/helpers.py)."""
import datetime
import json
import os
import re
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_designs import CHANGED, Case, page, pick, states, words     # noqa: E402

from deck import helpers                                       # noqa: E402
from deck.build import deck_data                               # noqa: E402

NOW = datetime.datetime.now(datetime.timezone.utc)
ASKED = ('asked-for', 'What you asked for'), ('choices-made', 'Choices I made for you')


class Helpers(Case):
    REAL_HELPERS = True

    def setUp(self):
        super().setUp()
        self.home = os.path.join(self.tmp, 'claude')
        self.chat = os.path.join(self.home, 'projects', 'p', 'chat-1')
        os.makedirs(self.chat + '/subagents')
        self.said(self.chat + '.jsonl', 'Build the list')
        p = mock.patch.dict(os.environ, {'CLAUDE_CONFIG_DIR': self.home, 'CLAUDE_CODE_SESSION_ID': 'chat-1'})
        p.start()
        self.addCleanup(p.stop)
        self.code("useSwitch('chatListDesign')")
        for i, s in enumerate(['settings', 'library', 'projects', 'games']):
            self.ref(s, days=1, colour=f'#{i}{i}4455')
        self.deck = os.path.join(self.tmp, 'd.json')

    def ref(self, name, days=0, screen=None, **label):
        self.shot('ref-' + name, colour=label.pop('colour', '#224455'), label={'screen': screen or name, 'taken': (NOW - datetime.timedelta(days=days)).isoformat(), **label})

    def said(self, path, task, printed=''):
        with open(path, 'w') as f:
            for o in ({'type': 'user', 'message': {'role': 'user', 'content': task}}, {'type': 'user', 'message': {'role': 'user', 'content': [{'type': 'tool_result', 'content': printed}]}}):
                f.write(json.dumps(o) + '\n')

    def helper(self, task, *a, name='h'):
        """Runs the command the way a helper started with `task` would."""
        code, said = self.cli(*a)
        if code == 0:
            self.said(f'{self.chat}/subagents/agent-{name}.jsonl', task, said)
        return code, said

    def find(self, *screens, new=('--nothing-new',), task='Follow scripts/ui-review/reference-finder.md', name='list'):
        shots = [x for s in screens or ('settings', 'library', 'projects') for x in ('--screen', os.path.join(self.tmp, f'ref-{s}.png'), s.title(), 'how its rows are spaced')]
        return self.helper(task, 'references', self.deck, '--for', name, *shots, *new, name='finder')

    def edit(self, *pics, task='Follow scripts/ui-review/wording-editor.md', name='editor'):
        return self.helper(task, 'worded', self.deck, *(os.path.join(self.tmp, f'{p}.png') for p in pics or ('a', 'b')), '--no-changes', name=name)

    def design(self, **kw):
        return self.spec([page('P-1', 'design'), pick(**{'matched': 'list', **kw})])

    def errs(self, spec=None):
        return self.check(spec or self.design())[0]


class References(Helpers):
    def setUp(self):
        super().setUp()
        self.edit()

    def test_a_design_with_its_screens_builds_and_draws_them(self):
        self.assertEqual(self.find(new=('--new', 'the star button'))[0], 0)
        self.assertEqual(self.errs(), [])
        m = next(s for s in deck_data(self.load(self.design()), {})['steps'] if s['id'] == 'Q-1')['matched']
        self.assertEqual(m['new'], ['the star button'])
        self.assertEqual([s['label'] for s in m['screens']], ['Settings: how its rows are spaced', 'Library: how its rows are spaced', 'Projects: how its rows are spaced'])
        self.assertTrue(all(os.path.isfile(os.path.join(self.tmp, s['picture'])) for s in m['screens']))

    def test_what_an_option_adds_is_named_too(self):
        self.find(new=('--new', 'the star button'))
        s = self.design()
        s['steps'][1]['variants'][1]['reuse'] = {'new': ['a round dial', 'the star button']}
        m = next(x for x in deck_data(self.load(s), {})['steps'] if x['id'] == 'Q-1')['matched']
        self.assertEqual(m['new'], ['the star button', 'a round dial'])

    def test_a_design_without_them_does_not_build(self):
        s = self.design()
        del s['steps'][1]['matched']
        self.has(self.errs(s), 'reference-finder.md')
        self.has(self.errs(), 'no screens were chosen for "list"')

    def test_the_card_with_the_states_of_a_picked_design_needs_none(self):
        self.find()
        self.answer(self.design(), {'Q-1': {'v': 'pick', 'pick': 'a'}})
        self.edit('a', 'loading', 'empty', 'error', 'phone')
        self.assertEqual(self.errs(self.spec([*self.design()['steps'], states()])), [])

    def test_three_to_five(self):
        self.assertIn('three to five', self.find('settings', 'library')[1])

    def test_only_fresh_pictures_of_different_whole_screens(self):
        self.ref('old', days=30)
        self.ref('again', screen='library#open')
        self.ref('part', crop=[0, 0, 5, 5])
        self.shot('ref-clicked', label={'by': 'explore', 'screen': None})
        for name, why in (('old', 'days ago'), ('again', 'twice'), ('part', 'cut out'), ('clicked', 'shoot')):
            code, said = self.find('settings', 'library', name)
            self.assertEqual(code, 1, name)
            self.assertIn(why, said)

    def test_the_design_itself_is_no_reference(self):
        self.ref('mine', screen='chat')      # the screen the designs are pictures of, taken after them
        for p in ('a', 'b'):
            self.shot(p, label={'taken': (NOW - datetime.timedelta(hours=1)).isoformat()})
        self.edit()
        self.find('settings', 'library', 'mine')
        self.has(self.errs(), 'shows the design itself')
        self.ref('mine', screen='chat', days=1)      # the same screen before the design
        self.find('settings', 'library', 'mine')
        self.assertEqual(self.errs(), [])

    def test_a_picture_changed_afterwards(self):
        self.find()
        with open(self.deck[:-5] + helpers.FILE) as f:
            p = json.load(f)['references']['list']['screens'][0]['picture']
        self.shot(p[:-4], '#990000')
        self.has(self.errs(), 'changed')

    def test_it_was_a_separate_helper(self):
        self.find(task='Build the whole feature')
        self.has(self.errs(), 'no separate helper')


class Wording(Helpers):
    def setUp(self):
        super().setUp()
        self.find()

    def test_every_picture_is_covered(self):
        self.has(self.errs(), 'wording-editor.md')
        self.edit('a')
        e = self.errs()
        self.has(e, 'b.png')
        self.assertFalse(any('a.png' in x for x in e), e)
        self.edit('b', name='second')
        self.assertEqual(self.errs(), [])

    def test_a_screen_changed_afterwards_is_read_again(self):
        self.edit()
        self.shot('b', '#112211')
        self.has(self.errs(), 'b.png')

    def test_a_crop_of_a_picture_it_read_is_covered(self):
        self.edit()
        self.cli('crop-shot', os.path.join(self.tmp, 'b.png'), os.path.join(self.tmp, 'c.png'), '0', '0', '40', '40')
        os.replace(os.path.join(self.tmp, 'c.png'), os.path.join(self.tmp, 'b.png'))
        self.assertEqual(self.errs(), [])

    def test_the_builder_cannot_do_it_itself(self):
        code, said = self.cli('worded', self.deck, os.path.join(self.tmp, 'a.png'), os.path.join(self.tmp, 'b.png'), '--no-changes')
        self.said(self.chat + '.jsonl', 'Build the list', said)
        self.has(self.errs(), 'no separate helper')
        self.said(self.chat + '/subagents/agent-builder.jsonl', 'Build this from the plan', said)
        self.has(self.errs(), 'no separate helper')

    def test_reading_the_evidence_file_is_not_making_it(self):
        self.edit(task='Build this')
        with open(self.deck[:-5] + helpers.FILE) as f:
            self.said(self.chat + '/subagents/agent-x.jsonl', 'Follow wording-editor.md', f.read())
        self.has(self.errs(), 'no separate helper')

    def test_without_a_chat_record_it_says_it_cannot_tell(self):
        self.edit(task='Build this')
        os.remove(self.chat + '.jsonl')
        e, w = self.check(self.design())
        self.assertEqual(e, [])
        self.has(w, 'cannot be shown')

    def test_no_changes_is_said_out_loud(self):
        self.assertEqual(self.cli('worded', self.deck, os.path.join(self.tmp, 'a.png'))[0], 1)
        self.assertEqual(self.cli('worded', self.deck, os.path.join(self.tmp, 'gone.png'), '--no-changes')[0], 1)


class HandsOff(Helpers):
    def hands_off(self, pic=True, **kw):
        L = lambda i, name, head, calls, **k: {'id': i, 'words': True, 'surface': 'Chats', 'path': 'The list', 'headline': head, 'list': name, 'calls': calls, **k}   # noqa: E731
        shown = {'picture': 'new.png', 'shows': 'built', 'visual': True} if pic else {}
        return self.spec([page('P-1', 'after'), L('L-1', ASKED[0][0], ASKED[0][1], [{'id': 'a', 'call': 'Make the list wider.', 'why': 'Names are cut.'}]),
                          page('P-2', 'after'), L('L-2', ASKED[1][0], ASKED[1][1], [{'id': 'c', 'call': 'It fills the screen.', 'when': 'When you open it', 'then': 'Names fit.', **shown}], **kw), CHANGED],
                         'after', hands_off='do it without me')

    def test_the_finished_design_needs_both(self):
        e = self.errs(self.hands_off())
        self.has(e, 'reference-finder.md')
        self.has(e, 'wording-editor.md')
        self.find()
        self.edit('new')
        self.assertEqual(self.errs(self.hands_off(matched='list')), [])

    def test_a_mistyped_finished_picture_is_refused_by_name(self):
        for kw in ({}, {'approved': 'D-1'}):
            s = self.hands_off()
            row = s['steps'][3]['calls'][0]
            for k in ('picture', 'shows', 'visual'):
                row.pop(k)
            row.update(finished='typo.png', **kw)
            with open(self.deck, 'w') as f:
                json.dump(s, f)
            code, said = self.cli('build', self.deck)
            self.assertEqual(code, 1)
            self.assertRegex(said, r'L-2/c: [^\n]*typo\.png')

    def test_work_with_nothing_to_see_needs_neither(self):
        self.assertEqual(self.errs(self.hands_off(pic=False)), [])


class OldDecks(Helpers):
    def test_a_deck_started_before_is_left_alone(self):
        with open(os.path.join(self.tmp, 'd.html'), 'w') as f:
            f.write('<script>const DECK={"built": {"at": "2026-12-01T09:00:00Z", "ids": ["Q-1"]}};</script>')
        s = self.design()
        del s['steps'][1]['matched']
        self.assertEqual(self.errs(s), [])


class Briefs(unittest.TestCase):
    def test_each_brief_ends_in_the_command_that_leaves_its_evidence(self):
        here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        for brief, command in (('reference-finder.md', 'references'), ('wording-editor.md', 'worded')):
            with open(os.path.join(here, brief)) as f:
                self.assertRegex(f.read(), re.escape(f'review-cards.py {command} '))


if __name__ == '__main__':
    unittest.main()
