"""A picture of proposed or finished work with a simple screen mistake does not build (deck/mistakes.py)."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_designs import CHANGED, Case, page, pick, rows           # noqa: E402

from deck import mistakes                                      # noqa: E402
from deck.shotmark import crop_shot, read_mark                 # noqa: E402

ORDER = {'kind': 'order', 'say': 'the filled button "Save" is left of "Cancel"', 'at': [10, 10, 20, 10]}
LINE = {'kind': 'line', 'say': 'a line runs across the whole width of a box', 'at': [0, 50, 80, 2]}


class Mistakes(Case):
    def setUp(self):
        super().setUp()
        self.git('add', '.')
        self.git('commit', '-qm', 'the app before')
        self.git('update-ref', 'refs/remotes/origin/master', 'HEAD')
        self.old = subprocess.run(['git', '-C', self.app, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
        self.code("useSwitch('chatListDesign2')")
        p = mock.patch.object(mistakes, 'CACHE', tempfile.mkdtemp())
        p.start()
        self.addCleanup(p.stop)

    def deck(self, **kw):
        return self.spec([page('P-1', 'design'), {**pick(), 'in_app': ['chatListDesign2']}], **kw)

    def errs(self, spec=None):
        return self.check(spec or self.deck())

    def evidence(self, *found, app=None, screen='chat', theme='light', name='old'):
        os.makedirs(os.path.join(self.tmp, mistakes.BEFORE_DIR), exist_ok=True)
        self.shot(os.path.join(mistakes.BEFORE_DIR, name), mistakes=found, label={'app': app or self.old, 'screen': screen, 'theme': theme})

    def test_a_clean_picture_builds(self):
        self.assertEqual(self.errs(), ([], []))

    def test_the_refusal_names_the_picture_the_mistake_and_the_way_out(self):
        self.shot('a', mistakes=[ORDER, LINE])
        errs = self.errs()[0]
        self.assertEqual(len(errs), 1, errs)
        for part in ('Q-1/a', 'a.png', ORDER['say'], LINE['say'], 'take the picture again', 'screen-mistakes.mjs', 'app-before'):
            self.assertIn(part, errs[0])

    def test_not_checked_is_not_clean(self):
        for bad in ({'v': 1, 'failed': 'the page was busy'}, None, {'v': 1}):
            self.shot('a', checks=bad)
            self.has(self.errs()[0], 'again')

    def test_a_picture_of_todays_app_may_show_a_mistake(self):
        self.shot('new', mistakes=[ORDER])
        s = self.spec([page('P-1', 'design'), rows(picture='new.png', shows='today')])
        self.assertEqual(self.errs(s), ([], []))
        s['steps'][1]['calls'][0]['shows'] = 'proposed'
        self.has(self.errs(s)[0], 'L-1/r')
        s['steps'][1]['calls'][0] = {**rows()['calls'][0], 'screens': [{'picture': 'new.png', 'label': 'The list', 'shows': 'built'}]}
        self.has(self.errs(s)[0], 'L-1/r')

    def test_every_option_of_a_pick_counts_whatever_it_says_it_shows(self):
        self.shot('a', mistakes=[ORDER])
        s = self.deck()
        for shows in ('today', 'built'):
            s['steps'][1]['variants'][0]['shows'] = shows
            self.has(self.errs(s)[0], 'Save')

    def test_his_own_words_unchecked_is_said(self):
        s = self.deck()
        del s['goal'], s['parts']
        page_ = os.path.join(self.tmp, 'decisions.md')
        for typed in (False, True):
            with open(page_, 'w') as f:
                f.write('# Chats\nGoal: Never lose a chat.\n## list | The chat list | current\n' + ('- D1 | 2026-12-01 | asked | deck\n  He reworded “Old” to:\n  > New\n' if typed else ''))
            errs = mistakes.problems(self.load(s))[0]
            self.assertEqual(any('words he typed' in e and page_ in e for e in errs), typed, errs)
        for k in 'ab':
            self.shot(k, checks={'v': 2, 'ran': ['line', 'words'], 'mistakes': []})
        self.assertEqual(mistakes.problems(self.load(s))[0], [])

    def test_the_finished_side_of_a_before_and_after_counts(self):
        self.shot('new', mistakes=[ORDER])
        self.has(self.errs(self.spec([page('P-1', 'design'), rows(picture='new.png', before='a.png')]))[0], 'new.png')

    def test_a_deck_not_about_the_app_and_an_older_deck_are_left_alone(self):
        self.shot('a', checks=None)
        self.has(self.errs(self.deck(not_the_app='plain test squares'))[0], 'a.png was not checked')
        for k in 'ab':
            subprocess.run(['magick', '-size', '80x60', 'xc:#123', os.path.join(self.tmp, k + '.png')], check=True)
        self.assertEqual(self.errs(self.deck(not_the_app='plain test squares'))[0], [])
        self.shot('a', checks=None)
        self.shot('b')
        with open(os.path.join(self.tmp, 'd.answers.json'), 'w') as f:
            json.dump({'deck': 'd', 'built': {'at': '2026-12-01T09:00:00Z'}, 'answers': {}}, f)
        self.assertEqual(self.errs()[0], [])

    def test_only_what_is_inside_a_crop_counts(self):
        def cropped(box, found, src='whole'):
            self.shot('whole', mistakes=found)
            crop_shot(os.path.join(self.tmp, src + '.png'), os.path.join(self.tmp, 'a.png'), box)
            return self.errs()[0]
        self.assertEqual(cropped((0, 25, 80, 20), [ORDER, LINE]), [])
        self.has(cropped((0, 5, 80, 20), [ORDER, LINE]), 'Save')
        self.assertNotIn(LINE['say'], self.errs()[0][0])
        # A scrolling area is reported whole; the mistake is only at the edge it names.
        cut = {'kind': 'cutoff', 'say': 'a scrolling area cuts off sharply at its bottom edge instead of fading', 'at': [0, 0, 80, 55]}
        self.assertEqual(cropped((0, 5, 80, 20), [cut]), [])
        self.has(cropped((0, 40, 80, 20), [cut]), 'scrolling area')

    def test_a_crop_of_a_crop_still_knows_where_it_is(self):
        self.shot('whole', mistakes=[LINE])
        p = lambda n: os.path.join(self.tmp, n + '.png')   # noqa: E731
        crop_shot(p('whole'), p('half'), (0, 30, 80, 30))
        crop_shot(p('half'), p('a'), (0, 15, 80, 10))
        self.assertEqual((read_mark(p('a'))['crop'], read_mark(p('a'))['full']), ([0, 45, 80, 10], [80, 60]))
        self.has(self.errs()[0], LINE['say'])

    def test_a_mistake_the_app_already_had_is_told_not_refused(self):
        self.shot('a', mistakes=[ORDER])
        self.evidence(ORDER)
        errs, warns = self.errs()
        self.assertEqual(errs, [])
        self.assertTrue(any(ORDER['say'] in w and 'card' in w for w in warns), warns)

    def test_what_does_not_prove_it(self):
        self.shot('a', mistakes=[ORDER])
        self.code('the feature')
        self.git('commit', '-qam', 'the feature')
        mine = subprocess.run(['git', '-C', self.app, 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
        for kw in ({'app': mine}, {'app': 'f' * 40}, {'app': '--all'}, {'screen': 'settings'}, {'theme': 'midnight'}):
            self.evidence(ORDER, **kw)
            self.code("useSwitch('chatListDesign2')")
            self.has(self.errs()[0], 'Save')
        self.evidence(LINE)
        self.has(self.errs()[0], 'Save')
        # A picture in the deck that only SAYS it is today's app is a declaration.
        self.shot('b', mistakes=[ORDER])
        s = self.deck()
        s['steps'][1]['variants'][1]['shows'] = 'today'
        self.has(self.errs(s)[0], 'a.png')

    def test_a_second_one_like_it_is_new(self):
        self.shot('a', mistakes=[ORDER, {**ORDER, 'at': [40, 10, 20, 10]}])
        self.evidence(ORDER)
        self.has(self.errs()[0], 'Save')

    def test_his_words_changed_is_never_old_news(self):
        words = {'kind': 'words', 'say': 'his words were changed (D3)', 'at': [0, 0, 9, 9]}
        self.shot('a', mistakes=[words])
        self.evidence(words)
        self.has(self.errs()[0], 'his words')

    def test_a_different_state_of_the_same_screen_proves_it(self):
        self.shot('a', mistakes=[ORDER], label={'screen': 'chat#new-look'})
        self.evidence(ORDER)
        self.assertEqual(self.errs()[0], [])

    def test_app_before_photographs_the_app_without_the_feature(self):
        self.shot('a', mistakes=[ORDER], label={'screen': 'chat#new-look'}, size='585x1266')
        asked = []

        def shoot(cmd, **kw):
            app, out = cmd[cmd.index('--worktree') + 1], cmd[cmd.index('--out') + 1]
            with open(os.path.join(app, 'desktop', 'src', 'ChatList.tsx')) as f:
                asked.append((cmd[2], cmd[cmd.index('--width') + 1], 'chatListDesign2' in f.read()))
            if cmd[2] == 'chat':   # the new state is not in the old app
                os.makedirs(os.path.join(out, 'chat'))
                self.shot(os.path.relpath(os.path.join(out, 'chat', 'light'), self.tmp), mistakes=[ORDER], size='585x1266')
            return subprocess.CompletedProcess(cmd, 0, '', '')
        with mock.patch.object(mistakes, 'shoot', shoot):
            code, said = self.cli('app-before', self.load_path(self.deck()))
        self.assertEqual(code, 0, said)
        self.assertEqual(asked, [('chat#new-look', '390', False), ('chat', '390', False)])
        self.assertEqual(self.errs()[0], [])
        self.assertEqual(os.listdir(mistakes.CACHE) if os.path.isdir(mistakes.CACHE) else [], [])

    def load_path(self, spec):
        self.load(spec)
        return self.path

    def test_the_finished_screen_beside_the_approved_one_is_checked(self):
        self.shot('new', mistakes=[ORDER])
        s = self.spec([page('P-1', 'after'), rows(approved='L-9', finished='new.png'), CHANGED], 'after')
        self.has(mistakes.problems(self.load(s))[0], 'new.png')


if __name__ == '__main__':
    unittest.main()
