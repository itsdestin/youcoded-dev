"""What a session met taking one feature from first deck to an approved Before build: a skippable box, fact pages, an accepted
list, a preview that must not answer for him, and a design's states that look as they do today."""
import json
import os
import sys
import threading
import unittest
import urllib.request
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_designs import Case, page, pick, states, words            # noqa: E402

from deck import designs                                      # noqa: E402
from deck.build import deck_data                              # noqa: E402
from deck.gate import check_gate                              # noqa: E402
from deck.preview import page_count                           # noqa: E402
from deck.spec import load_spec                                # noqa: E402
from deck.serve import answers_path, make_server, summary              # noqa: E402


def step(i, head, **kw):
    return {'id': i, 'words': True, 'surface': 'Chats', 'path': 'The chat list', 'headline': head, **kw}


def box(**kw):
    return step('B-1', 'How do you picture it?', today='A list.', problem='It is slow.', proposal='Say how you see it.', answer='words', **kw)


def facts(i='F-1', head='What exists today', **kw):
    return step(i, head, context=True, calls=[{'id': 'f', 'call': 'There is a list.', 'why': 'It was checked.'}], **kw)


def ticks(**kw):
    return step('L-1', 'What the list does', calls=[{'id': 'r', 'call': 'The list is wider.', 'when': 'When you open a chat', 'then': 'Long names fit.'}], **kw)


class Skipping(Case):
    def skipped(self, **kw):
        self.answer(self.spec([page('P-1', 'understanding'), box(**kw)], 'understanding'), {'B-1': {'v': 'skip', 'seconds': 4}})

    def moved(self, **kw):
        self.load(self.spec([page('P-1', 'understanding'), box(**kw), page('P-2', 'design'), ticks()], 'design'))
        return self.cli('build', self.path)

    def test_a_skip_of_a_skippable_box_is_an_answer(self):
        self.skipped(optional=True)
        code, said = self.moved(optional=True)
        self.assertEqual(code, 0, said)
        s = next(s for s in deck_data(load_spec(self.path), {})['steps'] if s['id'] == 'B-1')
        self.assertTrue(s['optional'])
        self.assertEqual((s['grow']['answered'], s['grow']['answer']), (True, 'Skipped'))

    def test_it_was_skippable_when_he_saw_it(self):
        self.skipped()
        code, said = self.moved(optional=True)
        self.assertEqual(code, 1)
        self.assertEqual(said.count('He skipped this. Remove the card and add it to `retired` with why.'), 1, said)

    def test_what_he_typed_after_all_still_counts(self):
        self.answer(self.spec([page('P-1', 'understanding'), box(optional=True)], 'understanding'), {'B-1': {'v': 'wrote', 'text': 'like a map'}})
        self.has([self.moved(optional=True)[1]], 'asked for a change')

    def test_a_pasted_picture_is_an_answer_even_with_no_words(self):
        pic = {'attach': {'text': [{'kind': 'image', 'name': 'sketch.png', 'path': '/d/a.png'}]}}
        for given in ({'v': 'skip', **pic}, {'v': 'wrote', **pic}):   # a page saved it as a skip before
            for kw in ({}, {'optional': True}):
                for f in os.listdir(self.tmp):
                    if f.startswith('d.'):
                        os.remove(os.path.join(self.tmp, f))
                self.answer(self.spec([page('P-1', 'understanding'), box(**kw)], 'understanding'), {'B-1': given})
                code, said = self.moved(**kw)
                self.assertEqual(code, 1)
                self.assertNotIn('skipped', said)
                self.has([said], 'asked for a change')
                self.assertIn('a picture (sketch.png)', said)
                code, said = self.moved(resolved='The list follows your sketch.', **kw)
                self.assertEqual(code, 0, said)
                s = next(s for s in deck_data(load_spec(self.path), {})['steps'] if s['id'] == 'B-1')
                self.assertEqual(s['grow']['answer'], 'You attached a picture (sketch.png)')
        self.assertIn('0 skipped', summary({**load_spec(self.path), 'steps': [box()], 'grows': False}, {'answers': {'B-1': {'v': 'skip', **pic}}}))

    def test_a_picture_left_as_the_note_on_an_open_question_is_not_lost(self):
        from deck.grows import round_notes
        a = {'v': 'skip', 'attach': {'note': [{'kind': 'image', 'name': 's.png', 'path': '/d/s.png'}]}}
        self.assertEqual(list(round_notes({'answers': {'Q-1': a}}, ())), ['Q-1'])

    def test_only_a_typed_answer_can_be_skippable(self):
        s = self.load(self.spec([page('P-1', 'design'), ticks(optional=True)]))
        from deck.spec import validate
        self.has(validate(s)[0], 'optional')


class Accepted(Case):
    def test_an_accepted_reopened_list_says_what_to_do(self):
        self.answer(self.spec([page('P-1', 'design'), ticks()]), {'L-1': {'v': 'other', 'changes': {'r': 'wider still'}}})
        again = ticks(reopened='You asked for it wider still.')
        again['calls'][0]['then'] = 'Even the longest name fits.'
        self.answer(self.spec([page('P-1', 'design'), again]), {'L-1': {'v': 'yes', 'ok': {'r': True}}}, '20261202')
        for spec in (self.spec([page('P-1', 'design'), again]), self.spec([page('P-1', 'design'), again, page('P-2', 'before'), {**ticks(), 'id': 'L-2', 'headline': 'More'}], 'before')):
            self.load(spec)
            code, said = self.cli('build', self.path)
            self.assertEqual(code, 1)
            self.assertIn('L-1: He has accepted this. Remove `reopened`.', said)
            self.assertEqual(said.count('L-1'), 1, said)


    def test_an_older_deck_that_built_keeps_building(self):
        again = ticks(reopened='You asked for it wider.', reframed='It is now measured.')
        self.answer(self.spec([page('P-1', 'design'), again]), {'L-1': {'v': 'yes', 'ok': {'r': True}}})
        for f in os.listdir(self.tmp):
            if f.startswith('d.') and 'as-built' not in f:
                with open(os.path.join(self.tmp, f)) as h:
                    text = h.read()
                with open(os.path.join(self.tmp, f), 'w') as h:
                    h.write(text.replace(', "way": 2', ''))
        self.load(self.spec([page('P-1', 'design'), again]))
        code, said = self.cli('build', self.path)
        self.assertEqual(code, 0, said)


class Parts(Case):
    def test_a_page_may_name_its_part_and_an_unknown_one_is_refused(self):
        with open(os.path.join(self.tmp, 'decisions.md'), 'w') as f:
            f.write('# Chats\nGoal: Find any chat.\n## list | The list | current\n')
        p = mock.patch.dict(os.environ, {'CLAUDE_CODE_SESSION_ID': ''})   # this chat's own messages are not this deck's
        p.start()
        self.addCleanup(p.stop)
        for where in (0, 1):
            for part, code in (('list', 0), ('lits', 1)):
                s = self.spec([page('P-1', 'design'), ticks()])
                del s['goal'], s['parts']
                s['steps'][where]['part'] = part
                self.load(s)
                got, said = self.cli('build', self.path)
                self.assertEqual(got, code, said)
                if code:
                    self.assertIn('the parts are: list', said)


class FactPages(Case):
    def pages(self, steps, **kw):
        s = self.load(self.spec(steps, **kw))
        return s, {p['id']: p for p in deck_data(s, {})['pages']}

    def test_on_a_first_deck_a_fact_page_has_not_been_seen(self):
        s, p = self.pages([page('P-1', 'design'), ticks(), page('P-2', 'design'), facts()])
        self.assertTrue(p['P-2']['unseen'])
        self.assertNotIn('new', p['P-2'])     # everything is new on a first deck, so nothing is tagged
        self.assertNotIn('unseen', p['P-1'])
        self.assertEqual(page_count(s), 2)

    def test_later_only_new_facts_are_unseen(self):
        first = [page('P-1', 'design'), ticks(), page('P-2', 'design'), facts()]
        self.answer(self.spec(first), {'L-1': {'v': 'yes', 'ok': {'r': True}}})
        s, p = self.pages([*first, page('P-3', 'design'), facts('F-2', 'What is different now')])
        self.assertNotIn('unseen', p['P-2'])
        self.assertTrue(p['P-3']['unseen'] and p['P-3']['new'])
        self.assertEqual(page_count(s), 2)    # the two he is done with fold into one


class Preview(Case):
    def test_a_preview_server_keeps_nothing(self):
        s = self.load(self.spec([page('P-1', 'design'), ticks()]))
        self.cli('build', self.path)
        srv, url = make_server(s, 0, lambda state: self.fail('a preview is never submitted'), read_only=True)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        for path in ('/answers', '/submit', '/dev', '/attach'):
            req = urllib.request.Request(url.rsplit('/', 1)[0] + path, data=b'{"deck": "d", "answers": {"L-1": {"ok": {"r": true}}}}', headers={'content-type': 'application/json'}, method='POST')
            self.assertEqual(json.load(urllib.request.urlopen(req, timeout=5)), {'ok': True})
        self.assertFalse(os.path.exists(answers_path(s)))


class NotBuiltYet(Case):
    def test_the_gate_names_the_next_step(self):
        self.load(self.spec([page('P-1', 'before'), ticks()], 'before'))
        problems = check_gate(self.path)[0]
        self.has(problems, 'Move this deck to stage `after` and add its After build pages.')
        self.assertFalse(any('no after-build walkthrough' in p for p in problems), problems)


class AsToday(Case):
    def setUp(self):
        super().setUp()
        self.code("add('chat'); useSwitch('x')")
        self.git('add', '.')
        self.git('commit', '-qm', 'before')
        self.git('update-ref', 'refs/remotes/origin/master', 'HEAD')
        self.code("add('chat'); add('brand-new'); useSwitch('chatListDesign')")

    def deck(self, screen='chat', **unchanged):
        self.shot('a', label={'screen': screen})
        self.answer(self.spec([page('P-1', 'design'), pick()]), {'Q-1': {'v': 'pick', 'pick': 'a'}})
        st = states()
        st['screens'] = [s for s in st['screens'] if s.get('state') not in unchanged]
        return self.spec([page('P-1', 'design'), pick(), {**st, 'unchanged': unchanged}])

    def test_a_state_that_looks_as_it_does_today_needs_no_picture(self):
        s = self.deck(loading='The grey rows are not touched.', empty='The same line of text as now.')
        self.assertEqual(self.check(s)[0], [])
        q = next(x for x in deck_data(self.load(s), {})['steps'] if x['id'] == 'Q-2')
        self.assertEqual(sorted(q['unchanged']), ['empty', 'loading'])

    def test_a_screen_the_app_does_not_have_yet_has_no_state_to_keep(self):
        self.has(self.check(self.deck('brand-new', loading='The grey rows are not touched.'))[0], 'not in the app before this work')

    def test_it_needs_a_reason_and_one_story(self):
        self.has(self.check(self.deck(loading='same'))[0], 'unchanged is')
        s = self.deck(loading='The grey rows are not touched.')
        s['steps'][2]['screens'].append({'picture': 'loading.png', 'state': 'loading', 'shows': 'proposed'})
        self.has(self.check(s)[0], 'both')

    def test_a_phone_version_is_always_shown(self):
        self.has(self.check(self.deck(phone='It is the same on a phone.'))[0], 'unchanged is')


class Templates(unittest.TestCase):
    def test_the_walkthrough_says_what_the_builder_does(self):
        with open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'templates', 'walkthrough.json')) as f:
            text = f.read()
        for wrong in ('leaves untouched is accepted', 'leave `result` off'):
            self.assertNotIn(wrong, text)


if __name__ == '__main__':
    unittest.main()
