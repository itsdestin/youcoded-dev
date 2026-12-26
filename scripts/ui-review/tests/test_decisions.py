"""The decisions page (deck/decisions.py): his exact words, copied on Submit, filed by a session, never lost."""
import glob, io, json, os, shutil, sys, tempfile, threading, unittest, urllib.request
from contextlib import redirect_stderr, redirect_stdout
from unittest import mock
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE)); sys.path.insert(0, HERE)
import importlib.util
spec_ = importlib.util.spec_from_file_location('review_cards', os.path.join(os.path.dirname(HERE), 'review-cards.py')); rc = importlib.util.module_from_spec(spec_); spec_.loader.exec_module(rc)
from deck import decisions as D
from deck.serve import answers_path, make_server, record
from deck.spec import load_spec
from test_grows import base_spec, question

REPO = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
REAL = next(iter(glob.glob(os.path.join(REPO, 'docs', '*', 'design', '2026-12-23-agent-workflow'))), None)
START = '# Grow\nGoal: Grow things.\n## looks | How it looks | current\n## other | Other things | planned\n## unsorted | Not filed yet | current\n'
FULL = '''# Mesh
Goal: your devices act as one.
## closing | Close a chat, or quit | built
- D1 | 2026-12-23 | mesh-sync.simplify#L-14/closed | pic: images/a b.png
  Closing a chat closes it on all.
  > *intentionally* closing
  >
  >   two lines, "quoted" | with a bar
  Unsettled: 2026-12-11, "he said otherwise once".
- D2 | 2026-12-10 | chat:DECISIONS.md | pic: none
  It stays in Resume. (no exact words found)
- D3 | 2026-12-22 | mesh-sync#L-8/a+b | pic: none | clash: D1 | He said both | twice.
  What moves → The chat • The files (ticked)
## wording | Words on any screen | planned
- D5 | 2026-12-23 | mesh-sync#Q-59 | pic: none
  Unsent messages say "Not sent". (picked)
## unsorted | Not filed yet | current
'''
PAST = '''# Mesh: replaced decisions
Not current. Do not build from this page.
## closing
- D4 | 2026-11-09 | mesh-sync#Q-6 | pic: none | replaced-by: D1 | He said | closing is enough.
  Closed only when marked complete.
  > if i mark it
'''

ONE = START.replace('## other | Other things | planned\n', '')   # with one part, what he only accepts files itself


write = D._write


def rows(sid, *calls, **kw):
    return {'id': sid, 'words': True, 'surface': 'Decks', 'path': 'Rows', 'headline': 'What gets built', 'calls': [
        {'id': c, 'call': f'Row {c} is so.', 'why': 'Because.', 'more': {'today': 'x', 'problem': 'y', 'change': 'z'}} for c in calls], **kw}


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, self.tmp, True)
        self.d = os.path.join(self.tmp, 'deck'); os.makedirs(self.d)
        env = {'YOUCODED_DECISIONS_STATE': os.path.join(self.tmp, 'state'), 'CLAUDE_CONFIG_DIR': os.path.join(self.tmp, 'claude'),
               'CLAUDE_CODE_SESSION_ID': '', 'YOUCODED_APPEARANCE_FILE': os.path.join(self.tmp, 'none.json')}
        p = mock.patch.dict(os.environ, env); p.start(); self.addCleanup(p.stop)
        self.page = os.path.join(self.d, 'decisions.md')

    def deck(self, *steps, page=START, **over):
        self.path = os.path.join(self.d, 'grow.json')
        s = base_spec(**over)
        s['steps'] = [{'id': 'P-1', 'page': 'Design', 'intro': 'Pick.', 'stage': 'design'}] + list(steps or (question('Q-1', 'Which way?'),))
        write(self.path, json.dumps(s))
        if page:
            write(self.page, page)
        return load_spec(self.path)

    def submit(self, spec, answers, when='2026-12-25T18:00:00Z', **over):
        log = []
        D.copy_submit(spec, {'deck': 'grow', 'submitted': when, 'built': {'at': when}, 'answers': answers, **over}, log.append)
        return '\n'.join(log)

    def book(self):
        return D.Book(self.page)

    def unsorted(self):
        return self.book().part('unsorted')['entries']

    def cli(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            code = rc.main(list(args))
        return code, out.getvalue(), err.getvalue()

    def dec(self, action, *args, ok=True):
        code, out, err = self.cli('decisions', action, self.path, *args)
        self.assertEqual(code, 0 if ok else 1, out + err)
        return out if ok else err

    def chat(self, *lines, sid='11111111-aaaa-bbbb-cccc-000000000000', on=True):
        """A chat record; each line is his text, or a whole record."""
        folder = os.path.join(self.tmp, 'claude', 'projects', '-x'); os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, sid + '.jsonl')
        with open(path, 'w') as f:
            for i, t in enumerate(lines):
                f.write(json.dumps(t if isinstance(t, dict) else said(i, t)) + '\n')
        if on:
            os.environ['CLAUDE_CODE_SESSION_ID'] = sid
        return path


def said(i, text, **over):
    return {'type': 'user', 'uuid': f'{i:08d}-0000-4000-8000-000000000000', 'timestamp': '2026-12-25T18:00:00Z', 'origin': {'kind': 'human'},
            'promptSource': 'typed', 'message': {'role': 'user', 'content': text}, **over}


class PageFile(Base):
    def test_a_page_and_its_history_come_back_byte_for_byte(self):
        self.assertEqual(D.page_text(D.parse_page(FULL)), FULL)
        self.assertEqual(D.history_text(*D.parse_history(PAST)), PAST)
        e = D.parse_page(FULL)['parts'][0]['entries']
        self.assertEqual(e[0]['words'], '*intentionally* closing\n\n  two lines, "quoted" | with a bar')
        self.assertEqual((e[1]['words'], e[2]['clash'], D.tick_rows(e[2])), (None, ['D1', 'He said both | twice.'], {'a': 'The chat', 'b': 'The files'}))

    def test_any_words_of_his_survive_the_file(self):
        self.deck()
        for w in ('> quoted\n- D9 | not an entry\n## not a part', ' leading and trailing  ', 'a\r\nb\tc\u2028d', 'half \ud83d emoji', 'x\n\n\ny\n'):
            b = self.book(); b.page['parts'][0]['entries'] = [{'id': 'D1', 'date': '2026-12-25', 'source': 'grow#Q-1', 'pic': 'none', 'plain': 'P.', 'words': w}]
            b.save(); self.assertEqual(self.book().entries()['D1']['words'], w)

    def test_a_malformed_page_is_refused_naming_the_line(self):
        for old, new, line in (('# Mesh', 'Mesh', 'line 1'), ('Goal: ', 'goal: ', 'line 2'), ('| built', '| done', 'line 3'), ('- D2 | 2026-12-10', '- D2 | Dec 10', 'line 10'),
                               ('  It stays', 'It stays', 'line 11'), ('  > *int', '  *int', 'line 6'), ('- D2 |', '- D1 |', 'line 10'), ('## wording', '## closing', 'line 14'),
                               ('| clash:', '| replaced-by:', 'line 12')):
            with self.subTest(new), self.assertRaisesRegex(D.DecisionsError, line + ':'):
                D.parse_page(FULL.replace(old, new, 1))
        with self.assertRaisesRegex(D.DecisionsError, 'line 4'):
            D.parse_history(PAST.replace(' | replaced-by: D1 | He said | closing is enough.', ''))
        with self.assertRaisesRegex(D.DecisionsError, 'plain line'):
            D.parse_page(FULL.replace('## unsorted | Not filed yet | current\n', '- D8 | 2026-12-10 | chat:x | pic: none\n'))

    def test_deliver_gives_the_goal_the_list_everywhere_and_the_parts_named(self):
        self.deck(page=FULL.replace('## wording', '## everywhere'))
        t = D.deliver(self.page, ['closing'])
        self.assertTrue(t.startswith('# Mesh\nGoal: your devices act as one.\nParts:\nclosing | Close a chat, or quit | built | 3 entries\n'))
        self.assertLess(t.index('## everywhere'), t.index('## closing')); self.assertIn('  >   two lines, "quoted" | with a bar', t); self.assertNotIn('## unsorted', t)
        self.assertNotIn('## closing', D.deliver(self.page)); self.assertIn('## everywhere', D.deliver(self.page))
        self.assertEqual(self.dec('show', 'closing'), t + '\n')
        self.assertIn('the parts are: closing', self.dec('show', 'nope', ok=False))


class Submit(Base):
    def test_a_folder_without_a_page_is_untouched(self):
        spec = self.deck(page=None); before = sorted(os.listdir(self.d)); os.environ['CLAUDE_CODE_SESSION_ID'] = 's1'
        self.chat('do it blue')
        self.assertEqual(self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a'}}), '')
        self.assertEqual(D.check(spec), ([], [])); D.record_session(spec)
        self.assertEqual(sorted(os.listdir(self.d)), before); self.assertFalse(os.path.exists(os.path.join(self.tmp, 'state')))
        # An older deck: its page was built before a deck had to name its goal and parts, so it still needs neither.
        write(os.path.join(self.d, 'grow.html'), '<script>{"built": {"at": "2026-12-01T18:00:00Z"}}</script>')
        code, out, err = self.cli('build', self.path); self.assertEqual(code, 0, err); self.assertNotIn('decisions', out + err)
        self.assertFalse([f for f in os.listdir(self.d) if f.startswith('decisions')])

    def test_a_new_deck_without_a_page_names_its_own_goal_and_none_is_made(self):
        self.deck(page=None); code, _, err = self.cli('build', self.path); self.assertEqual(code, 1); self.assertIn('goal', err)
        q = question('Q-1', 'Which way?'); q['options'] = [dict(o) for o in q['options']]
        self.deck(q, page=None, goal='Grow things.', parts=[{'name': 'Looks', 'state': 'current'}])
        code, out, err = self.cli('build', self.path); self.assertEqual(code, 0, err); self.assertNotIn('decisions', out + err)
        self.assertFalse([f for f in os.listdir(self.d) if f.startswith('decisions')])

    def test_a_deck_that_does_not_grow_ignores_the_page(self):
        spec = self.deck(); spec['grows'] = False
        self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a'}}); self.assertEqual(self.unsorted(), []); self.assertEqual(D.check(spec), ([], []))

    def test_each_kind_of_answer_carries_his_words_and_the_plain_meaning(self):
        q3 = question('Q-3', 'Which picture?'); q3['options'][0]['picture'] = 'one.png'
        spec = self.deck(question('Q-1', 'Which way?'), question('Q-2', 'And this?'), q3, question('Q-4', 'Passed over?'), rows('L-1', 'a', 'b', 'c', 'd'),
                         rows('L-2', 'k', context=True), rows('L-3', 'm', context=True), question('Q-5', 'Left?'))
        self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'b', 'note': ' but "bigger"\nplease ', 't': 1}, 'Q-2': {'v': 'wrote', 'text': 'my own way'},
                           'Q-3': {'v': 'pick', 'pick': 'a', 'marks': [{'pic': 'option a', 'x': 10, 'y': 20, 'w': 5, 'h': 5, 'text': 'too dark'}]},
                           'Q-4': {'v': 'skip', 'seconds': 3}, 'L-1': {'v': 'other', 'ok': {'a': True, 'b': True}, 'changes': {'c': 'no i dont like this. '}},
                           'L-2': {'v': 'skip'}, 'L-3': {'v': 'other', 'changes': {'m': 'wrong'}}, 'Q-5': {'v': 'skip', 'note': 'ask me later'}},
                    pageNotes={'P-1': 'yeah nah'}, notes='all of it is fine')
        got = [(e['source'], e['plain'], e['words'], e['pic']) for e in self.unsorted()]
        self.assertEqual(got, [
            ('grow#Q-1', 'Which way? He picked: Second', ' but "bigger"\nplease ', 'none'),
            ('grow#Q-2', 'And this? He wrote his own answer.', 'my own way', 'none'),
            ('grow#Q-3', 'Which picture? He picked: First (picked)', None, 'one.png'),
            ('grow#Q-3', 'An area he marked on the picture (10% from the left, 20% down) for: Which picture? First', 'too dark', 'one.png'),
            ('grow#L-1/a+b', 'What gets built → Row a is so. • Row b is so. (ticked)', None, 'none'),
            ('grow#L-1/c', 'He asked for a change to: Row c is so.', 'no i dont like this. ', 'none'),
            ('grow#L-3/m', 'He asked for a change to: Row m is so.', 'wrong', 'none'),
            ('grow#Q-5', 'Left? He left a note.', 'ask me later', 'none'),
            ('grow#P-1', 'About the page “Design”: He left a note.', 'yeah nah', 'none'),
            ('grow#general', 'About anything else: He left a note.', 'all of it is fine', 'none')])
        self.assertEqual({e['date'] for e in self.unsorted()}, {'2026-12-25'})

    def test_words_he_retyped_statuses_and_pasted_pictures_are_kept(self):
        spec = self.deck(rows('L-1', 'a'))
        self.submit(spec, {'L-1': {'v': 'other', 'edits': {'x y': {'from': 'Old', 'to': 'New'}}, 'results': {'a': 'fail'}, 'asks': ['a'],
                                   'changes': {'a': 'like this'}, 'attach': {'change:a': [{'kind': 'image', 'name': 'p', 'path': os.path.join(self.d, 'grow.attachments/p.png')}]}}})
        self.assertEqual([(e['source'], e['words'], e['pic']) for e in self.unsorted()],
                         [('grow#L-1/a', 'like this', 'grow.attachments/p.png'), ('grow#L-1/x-y', 'New', 'none'), ('grow#L-1/a', None, 'none')])   # how a check came out is no decision

    def test_submitting_twice_changes_nothing(self):
        spec = self.deck(question('Q-1', 'Which way?'), rows('L-1', 'a', 'b'))
        a = {'Q-1': {'v': 'pick', 'pick': 'a', 'note': 'x'}, 'L-1': {'v': 'yes', 'ok': {'a': True, 'b': True}}}
        self.submit(spec, a, notes='hm'); first = D._read(self.page)
        self.assertIn('nothing new', self.submit(spec, a, notes='hm')); self.assertEqual(D._read(self.page), first)
        self.assertFalse(os.path.exists(os.path.join(self.d, 'decisions-history.md')))

    def test_an_answer_given_again_moves_the_old_one_to_the_history(self):
        spec = self.deck()
        self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a', 'note': 'old words'}}); self.dec('file', 'D1', 'looks', 'new')
        self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'b'}}, '2026-12-26T18:00:00Z')
        b = self.book(); self.assertEqual(list(b.entries()), ['D2']); self.assertEqual(b.history()[0]['words'], 'old words')
        self.assertEqual(b.history()[0]['replaced-by'], ['D2', 'He answered this again on 2026-12-26.']); self.assertEqual(b.past[0]['id'], 'looks')
        self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a', 'note': 'old words'}}, '2026-12-27T18:00:00Z')   # back to his first answer
        self.assertEqual(list(self.book().entries()), ['D3'])

    def test_a_list_answered_again_replaces_only_the_rows_he_looked_at(self):
        spec = self.deck(rows('L-1', 'a', 'b', 'c', 'd'))
        self.submit(spec, {'L-1': {'v': 'other', 'ok': {'a': True, 'b': True, 'c': True}, 'changes': {'d': 'smaller'}}})
        self.dec('file', 'D1,D2', 'looks', 'new')
        self.submit(spec, {'L-1': {'v': 'other', 'ok': {'a': True, 'd': True}, 'changes': {'b': 'not this'}}}, '2026-12-26T18:00:00Z')
        b = self.book()
        self.assertEqual({e['source']: e['id'] for e in b.entries().values()}, {'grow#L-1/a+b+c': 'D1', 'grow#L-1/d': 'D3', 'grow#L-1/b': 'D4'})   # b: only a comment, so his tick stays
        self.assertEqual({(e['source'], e['replaced-by'][0]) for e in b.history()}, {('grow#L-1/d', 'D3')})

    def test_a_comment_alone_never_retires_what_he_chose(self):
        spec = self.deck(question('Q-1', 'Which way?'), yesno('S-1', 'It depends.'), rows('L-1', 'a', 'b')); mark = {'marks': [{'pic': 'row a', 'x': 1, 'y': 1, 'text': 'here'}]}
        self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a', 'note': 'i want this exactly'}, 'S-1': {'v': 'yes'}, 'L-1': {'v': 'yes', 'ok': {'a': True, 'b': True}, 'note': 'good list'}})
        first = list(self.book().entries()); self.dec('file', ','.join(first), 'looks', 'new')
        for n, a in enumerate(({'Q-1': {'note': 'also make it blue'}, 'S-1': {'v': 'other', 'note': 'smaller'}, 'L-1': {'v': 'other', 'ok': {}, 'changes': {'b': 'shorter'}}},
                               {'Q-1': {'v': 'skip', 'note': 'and round'}, 'S-1': {'v': 'other', 'dk': True}, 'L-1': {'v': 'other', 'ok': {}, **mark}}, {'L-1': {'v': 'other', 'ok': {}, 'asks': ['a']}})):
            self.submit(spec, a, f'2026-12-2{6 + n}T18:00:00Z')
            self.assertEqual((self.book().history(), [i for i in first if i not in self.book().entries()]), ([], []))
        e = next(e for e in self.unsorted() if e['words'] == 'also make it blue')
        self.assertTrue(any(f'{e["id"]} is about the same question as {first[0]},' in x for x in D.check(spec)[0]))
        self.assertIn('still current: ' + first[0], self.dec('file', e['id'], 'looks', 'new'))
        self.submit(spec, {'L-1': {'v': 'other', 'ok': {'a': True}}}, '2026-12-29T18:00:00Z')   # one row ticked again says nothing about the note on the whole list
        self.assertIn('good list', [e['words'] for e in self.book().entries().values()])

    def test_correcting_a_submit_replaces_only_what_that_submit_said(self):
        spec = self.deck(question('Q-1', 'Which way?'), rows('L-1', 'a', 'b')); now, later = '2026-12-26T18:00:00Z', '2026-12-26T19:00:00Z'
        self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a', 'note': 'exactly'}}, notes='first round')
        a = {'Q-1': {'note': 'make it blue'}, 'L-1': {'v': 'yes', 'ok': {'a': True, 'b': True}}}; self.submit(spec, a, now, notes='hm')
        write(os.path.join(self.d, 'grow.answers.2026-12-26T18-00-00Z.json'), json.dumps({'deck': 'grow', 'submitted': now, 'built': {'at': now}, 'answers': a, 'notes': 'hm'}))
        self.submit(spec, {'Q-1': {'note': 'make it navy'}, 'L-1': {'v': 'other', 'ok': {'a': True}, 'changes': {'b': 'no'}}}, later, notes='hmm', sent_before=now, built={'at': now})
        b = self.book(); self.assertEqual({e['words'] for e in b.entries().values()}, {'exactly', 'first round', 'make it navy', None, 'no', 'hmm'})
        self.assertEqual({(e['source'], e['words']) for e in b.history()}, {('grow#Q-1', 'make it blue'), ('grow#L-1/b', None), ('grow#general', 'hm')})

    def test_a_resend_does_not_bring_back_what_chat_replaced(self):
        spec = self.deck(); a = {'Q-1': {'v': 'pick', 'pick': 'a'}}
        self.submit(spec, a); self.chat('actually make it green')
        self.dec('file', 'chat:00000000', 'looks', 'replaces', 'D1', '--why', 'He changed his mind.')
        self.submit(spec, a, sent_before='2026-12-25T18:00:00Z'); self.assertEqual(self.unsorted(), [])
        self.submit(spec, a, '2026-12-28T18:00:00Z'); self.assertEqual(len(self.unsorted()), 1)   # asked again, answered again

    def test_a_topic_settled_in_an_earlier_round_is_not_copied_again(self):
        spec = self.deck()
        write(os.path.join(self.d, 'grow.answers.1.json'), json.dumps({'deck': 'grow', 'submitted': '2026-12-01T18:00:00Z', 'built': {'at': 'B0'}, 'answers': {'Q-1': {'v': 'pick', 'pick': 'a'}}}))
        self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a'}}); self.assertEqual(self.unsorted(), [])

    def test_a_malformed_page_never_loses_a_submit(self):
        spec = self.deck(page=START.replace('Goal', 'Gaol'))
        self.assertIn('line 2', self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a', 'note': 'keep me'}}))
        errs = D.check(spec)[0]; self.assertEqual(len(errs), 1); self.assertIn('line 2', errs[0]); self.assertIn('safe in decisions-waiting.json', errs[0])
        write(self.page, START)
        self.assertIn('1 of his newer answers', self.dec('show'))
        self.assertIn('D1', D.check(spec)[0][0]); self.assertEqual(self.unsorted()[0]['words'], 'keep me')
        self.assertFalse(os.path.exists(os.path.join(self.d, 'decisions-waiting.json')))

    def test_a_submit_that_cannot_be_read_waits_and_stops_the_build(self):
        spec = self.deck()
        with mock.patch.object(D, '_step_entries', side_effect=KeyError('boom')):
            self.assertIn('boom', self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a'}})); self.assertIn('boom', D.check(spec)[0][0])
        self.assertIn('D1', D.check(spec)[0][0]); self.assertEqual(len(self.unsorted()), 1)

    def test_unsorted_has_no_limit(self):
        spec = self.deck(); self.submit(spec, {'Q-1': {'v': 'wrote', 'text': 'w' * 20000}}); self.assertEqual(len(self.unsorted()[0]['words']), 20000)

    def test_the_served_deck_and_the_pasted_summary_both_copy(self):
        spec = self.deck(); write(os.path.join(self.d, 'grow.html'), '<p>')
        srv, url = make_server(spec, 0, lambda s: None, log=lambda m: None); t = threading.Thread(target=srv.serve_forever, daemon=True); t.start()
        try:
            def post(where, a):
                urllib.request.urlopen(urllib.request.Request(url.rsplit('/', 1)[0] + where, json.dumps({'deck': 'grow', 'answers': a}).encode(), {'content-type': 'application/json'}), timeout=5).read()
            post('/answers', {'Q-1': {'v': 'pick', 'pick': 'a'}}); self.assertEqual(self.unsorted(), [])
            post('/submit', {'Q-1': {'v': 'pick', 'pick': 'a', 'note': 'go'}}); self.assertEqual(self.unsorted()[0]['words'], 'go')
        finally:
            srv.shutdown(); srv.server_close()
        os.remove(answers_path(spec)); write(self.page, START)
        self.assertEqual(record(spec, 'Q-1 pick b — "pasted"', log=lambda m: None), 0); self.assertEqual(self.unsorted()[0]['words'], 'pasted')


def yesno(sid, headline, **kw):
    return {'id': sid, 'words': True, 'surface': 'Decks', 'path': 'Rows', 'headline': headline, 'changed': 'Shown once, and after that the label carries it.',
            'notice': 'No means you want it every time.', 'yes': 'Yes', 'no': 'No', **kw}


class ApprovedText(Base):
    """An entry without his words keeps the deck's own text that he approved, labelled as that and never as his."""
    def notes(self):
        return {e['source']: [n for n in e.get('notes') or [] if not n.startswith(D.WAITS)] for e in self.unsorted()}

    def test_a_yes_keeps_the_whole_card_and_a_no_never_looks_approved(self):
        spec = self.deck(yesno('S-1', 'It depends.'), yesno('S-2', 'It depends.'), yesno('S-3', 'Said more.'), yesno('S-4', "Don't know."), yesno('S-5', 'Same.', changed='Same.', risk='It may stack.\n\nRarely.'))
        self.submit(spec, {'S-1': {'v': 'yes'}, 'S-2': {'v': 'no'}, 'S-3': {'v': 'yes', 'note': 'my words'}, 'S-4': {'v': 'other', 'dk': True}, 'S-5': {'v': 'yes'}})
        n = self.notes()
        self.assertEqual(n['grow#S-1'], ['Approved change: Shown once, and after that the label carries it.', 'Approved notice: No means you want it every time.'])
        self.assertEqual(n['grow#S-2'], ['Not approved change: Shown once, and after that the label carries it.', 'Not approved notice: No means you want it every time.'])
        self.assertEqual((n['grow#S-3'], n['grow#S-4']), (n['grow#S-1'], []))   # a comment beside a yes takes nothing away
        self.assertEqual(n['grow#S-5'], ['Approved notice: No means you want it every time.', 'Approved risk: It may stack. Rarely.'])   # nothing the plain line already says
        self.assertEqual([e['words'] for e in self.unsorted()], [None, None, 'my words', None, None])
        self.assertEqual(D.page_text(D.parse_page(D._read(self.page))), D._read(self.page))

    def test_a_pick_keeps_what_the_option_said(self):
        many = question('Q-2', 'Which ones?', pick='several'); many['options'][1]['cons'] = ['Plain.']; best = question('Q-3', 'And this?'); best['options'][0]['recommended'] = True
        spec = self.deck(question('Q-1', 'Which way?'), many, best)
        self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'b'}, 'Q-2': {'v': 'picks', 'picks': ['b', 'a']}, 'Q-3': {'v': 'pick', 'pick': 'a'}})
        n = self.notes()
        self.assertEqual(n['grow#Q-1'], ['Proposed before his pick: Do it the other way.', 'Approved option text: The second way.', 'Approved option pro: Rich.', 'Approved option con: Slow.'])
        self.assertEqual(n['grow#Q-2'][1:6], ['Approved option: First', 'Approved option text: The first way.', 'Approved option pro: Quick.', 'Approved option con: Plain.', 'Approved option: Second'])
        self.assertEqual(len(n['grow#Q-2']), 9)
        self.assertEqual(n['grow#Q-3'][0], 'Approved proposal: Do it the other way.')   # the recommended option is what the card proposed

    def test_the_text_of_a_row_follows_its_row(self):
        spec = self.deck(rows('L-1', 'a', 'b.1', 'c')); spec['steps'][1]['calls'][2]['more'] = 'Longer.'
        self.submit(spec, {'L-1': {'v': 'yes', 'ok': {'a': True, 'b.1': True, 'c': True}}})
        a, b, c = ['Approved row a: Because.', 'Approved row a: z'], ['Approved row b.1: Because.', 'Approved row b.1: z'], ['Approved row c: Because.', 'Approved row c: Longer.']
        self.assertEqual(self.notes(), {'grow#L-1/a+b.1+c': a + b + c})
        self.dec('part', 'moving', '--name', 'Move'); self.dec('file', 'D1/b.1', 'moving', 'new')
        e = self.book().entries(); self.assertEqual((e['D2']['notes'], e['D1']['notes']), (b, [*a, *c, D.EASY]))
        self.dec('file', 'D1', 'looks', 'new'); self.submit(spec, {'L-1': {'v': 'other', 'ok': {'c': True}, 'changes': {'a': 'no'}}}, '2026-12-26T18:00:00Z')
        self.assertEqual(self.book().entries()['D1']['notes'], a + c); self.dec('file', 'D3', 'looks', 'replaces', 'D1/a', '--why', 'He said no to a.')
        book = self.book(); self.assertEqual(book.entries()['D1']['notes'], c); self.assertEqual(book.history()[0]['notes'], a)

    def test_of_a_list_of_checks_only_what_he_changed_is_kept(self):
        spec = self.deck(rows('L-1', 'a', 'b', 'c', 'd'))
        for c in spec['steps'][1]['calls']:
            c['result'] = 'run'
        self.submit(spec, {'L-1': {'v': 'yes', 'results': {'b': 'pass', 'c': 'skip'}, 'changes': {'d': 'also this'}}})
        got = [(e['source'], e['plain'], e['words'], (e.get('notes') or [''])[0]) for e in self.unsorted()]
        self.assertEqual(got, [('grow#L-1/d', 'He asked for a change to: Row d is so.', 'also this', ''), ('grow#L-1/c', 'He set this to Skip: Row c is so. (answered)', None, 'Not approved row c: Because.')])

    def test_what_he_only_paged_past_is_never_approved(self):
        spec = self.deck(rows('C-1', *'abcd'), rows('L-1', 'x', 'y'), {'id': 'W-1', 'words': True, 'surface': 'a', 'path': 'b', 'headline': 'The words', 'screen': 'x.html'}, rows('L-2', 'x', 'y'), page=ONE)
        for c, res in zip(spec['steps'][1]['calls'], ('fail', 'todo', 'run', 'run')):
            c['result'] = res
        past = {'v': 'yes', 'accepted': True}
        self.submit(spec, {'C-1': {**past, 'results': {'d': 'skip'}}, 'L-1': past, 'W-1': past, 'L-2': {'v': 'yes', 'ok': {'x': True, 'y': True}}})
        self.assertEqual({e['source']: e['plain'] for e in self.book().entries().values()}, {'grow#C-1/d': 'He set this to Skip: Row d is so. (answered)', 'grow#L-2/x+y': 'What gets built → Row x is so. • Row y is so. (ticked)'})
        self.assertNotIn('Approved row d', D._read(self.page).replace('Not approved', ''))
        self.submit(spec, {'L-2': past}, '2026-12-26T18:00:00Z'); self.assertFalse(self.book().history())   # paging past it again changes nothing

    def test_no_text_twice_and_nothing_he_did_not_approve(self):
        spec = self.deck(yesno('S-1', 'It opens at once', changed='It opens at once.', notice='A list. It opens at once', risk='a list'), question('Q-1', 'Which?', checked='Read it.'), rows('L-1', 'a', 'b'))
        spec['steps'][2]['options'][0]['summary'] = 'first!'; a, b = spec['steps'][3]['calls']; b.update(why='Row b is so', more={}); a.update(when='You press it', then='Row a is so', more={'change': 'you press it.'})
        self.submit(spec, {'S-1': {'v': 'yes'}, 'Q-1': {'v': 'pick', 'pick': 'a'}, 'L-1': {'v': 'yes', 'ok': {'a': True, 'b': True}}}); n = self.notes()
        self.assertEqual(n['grow#S-1'], ['Approved notice: A list. It opens at once'])
        self.assertEqual(n['grow#Q-1'], ['Proposed before his pick: Do it the other way.', 'Approved option pro: Quick.', 'Approved option con: Plain.'])   # no Today, Problem, how it was checked, or the other option
        spec['steps'][2]['proposal'] = 'Either: the second way.'; self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'b'}}, '2026-12-26T18:00:00Z')
        self.assertIn('Approved option text: The second way.', self.notes()['grow#Q-1'])   # what was turned down never stands in for it
        self.assertEqual(n['grow#L-1/a+b'], ['Approved row a: You press it'])

    def test_a_page_without_the_text_sees_no_changed_entries(self):
        spec = self.deck(yesno('S-1', 'It depends.'), rows('L-1', 'a', 'b')); a = {'S-1': {'v': 'yes'}, 'L-1': {'v': 'yes', 'ok': {'a': True, 'b': True}}}
        self.submit(spec, a); old = '\n'.join(t for t in D._read(self.page).split('\n') if not t.startswith('  Approved')); write(self.page, old)
        self.assertIn('nothing new', self.submit(spec, a)); self.assertEqual(D._read(self.page), old)

    def test_a_card_rewritten_under_the_same_headline_and_approved_again_is_a_new_entry(self):
        spec = self.deck(yesno('S-1', 'It depends.'), rows('L-1', 'a', 'b')); a = {'S-1': {'v': 'yes'}, 'L-1': {'v': 'yes', 'ok': {'a': True, 'b': True}}}
        self.submit(spec, a); spec['steps'][1]['changed'] = 'Shown every time.'; spec['steps'][2]['calls'][0]['why'] = 'Newer reason.'
        self.submit(spec, a, '2026-12-26T18:00:00Z'); b = self.book()
        self.assertEqual({e['source'] for e in b.entries().values()}, {'grow#S-1', 'grow#L-1/a', 'grow#L-1/b'}); self.assertEqual(len(b.history()), 2)
        self.assertIn('Approved change: Shown every time.', b.entries()['D3']['notes'])

    def test_a_row_that_says_when_and_then_keeps_both(self):
        spec = self.deck(rows('L-1', 'a', 'b')); a, b = spec['steps'][1]['calls']; a.pop('why'); a.update(when='When you open a chat', then='Long names fit.', differs='The gap is wider.'); a.pop('more'); b.pop('more')
        self.submit(spec, {'L-1': {'v': 'yes', 'ok': {'a': True, 'b': True}}})
        self.assertEqual(self.notes()['grow#L-1/a+b'], ['Approved row a: When you open a chat: Long names fit.', 'Approved row a: The gap is wider.', 'Approved row b: Because.'])

    def test_every_picture_shown_together_keeps_its_file(self):
        sc = lambda *n: [{'picture': f'{x}.png', 'label': x.title(), 'shows': 'proposed'} for x in n]   # noqa: E731
        q = question('Q-1', 'Which way?'); q['options'][0]['screens'] = sc('one', 'two')
        done = rows('L-1', 'r', 's'); done['calls'][0]['screens'] = sc('row', 'phone'); done['calls'][1].update(approved='S-9', finished={'Normal': 'f-normal.png', 'Empty': 'f-empty.png'})
        design = yesno('S-9', 'All states.', screens=[{'picture': 'normal.png', 'label': 'Normal'}, {'picture': 'empty.png', 'state': 'empty'}], cannot={'offline': 'It only reads this computer.'}, unchanged={'loading': 'The list is not touched.'})
        result = rows('L-2', 'x', context=True); result['calls'][0].update(result='pass', picture='x.png')
        spec = self.deck(q, done, design, result)
        def area(pic):
            return {'pic': pic, 'x': 1, 'y': 2, 'w': 3, 'h': 4, 'text': pic}
        self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a', 'marks': [area('option a screen 2'), area('option a screen 9')]}, 'S-9': {'v': 'yes', 'marks': [area('screen 2')]}, 'L-2': {'v': 'other', 'marks': [area('row x')]},
                           'L-1': {'v': 'other', 'ok': {}, 'marks': [area(p) for p in ('row r screen 2', 'row s approved 2', 'row s finished 2', 'row s finished 1')]}})
        got = {e['words']: (e['source'], e['pic']) for e in self.unsorted() if e['words']}
        self.assertEqual(got, {'option a screen 2': ('grow#Q-1', 'two.png'), 'option a screen 9': ('grow#Q-1', 'none'), 'screen 2': ('grow#S-9', 'empty.png'), 'row x': ('grow#L-2/x', 'x.png'), 'row r screen 2': ('grow#L-1/r', 'phone.png'),
                               'row s approved 2': ('grow#L-1/s', 'empty.png'), 'row s finished 2': ('grow#L-1/s', 'f-empty.png'), 'row s finished 1': ('grow#L-1/s', 'f-normal.png')})
        yes = next(e for e in self.unsorted() if e['source'] == 'grow#S-9' and not e['words'])
        self.assertEqual(yes['pic'], 'normal.png'); self.assertIn('(also: empty.png)', yes['plain']); self.assertIn('Approved state: Offline never happens here: It only reads this computer.', yes['notes']); self.assertIn('Approved state: Loading looks as it does in the app today: The list is not touched.', yes['notes'])
        self.assertIn('Which way? First, “Two”', next(e['plain'] for e in self.unsorted() if e['words'] == 'option a screen 2'))

    def test_text_that_may_have_changed_since_is_not_called_approved(self):
        spec = self.deck(yesno('S-1', 'It depends.'))
        self.submit(spec, {'S-1': {'v': 'yes'}}, built={'at': 'x', 'spec_sha256': 'f' * 64})
        self.assertEqual(self.notes(), {'grow#S-1': [D.UNSURE]})

    def test_a_part_too_big_for_the_full_text_is_split_not_trimmed(self):
        spec = self.deck(rows('L-1', *'abcdefgh'))
        for c in spec['steps'][1]['calls']:
            c['why'] = 'w' * 900
        self.submit(spec, {'L-1': {'v': 'yes', 'ok': {c: True for c in 'abcdefgh'}}}); self.assertEqual(len(self.notes()['grow#L-1/a+b+c+d+e+f+g+h']), 16)
        err = self.dec('file', 'D1', 'looks', 'new', ok=False); self.assertIn('never shorten it', err); self.assertIn('text he approved', err); self.assertIn('D9/row+row', err)
        self.dec('file', 'D1/a+b+c+d', 'looks', 'new')

    def test_a_popup_pick_keeps_the_description(self):
        q = {'question': 'Which colour?', 'multiSelect': False, 'options': [{'label': 'Blue', 'description': 'Calm, but dull at night.'}, {'label': 'Red', 'description': 'Loud.'}]}
        def pop(i, notes):
            return said(i, [{'type': 'tool_result', 'content': 'x'}], origin=None, promptSource=None, toolUseResult={'questions': [q], 'answers': {'Which colour?': 'Blue'}, 'annotations': notes})
        self.deck(); self.chat(pop(1, {}), pop(2, {'Which colour?': {'notes': 'darker'}}))
        self.dec('file', 'chat:00000001', 'looks', 'new'); self.dec('file', 'chat:00000002', 'looks', 'new'); e = self.book().entries()
        self.assertEqual((e['D1']['notes'], e['D2'].get('notes') or []), (['Approved option text: Calm, but dull at night.'],) * 2)
        self.assertEqual(e['D2']['words'], 'darker')


class Filing(Base):
    def setUp(self):
        super().setUp()
        self.spec = self.deck(question('Q-1', 'Which way?'), rows('L-1', 'a', 'b', 'c'))
        self.submit(self.spec, {'Q-1': {'v': 'pick', 'pick': 'a'}, 'L-1': {'v': 'yes', 'ok': {'a': True, 'b': True, 'c': True}}})

    def test_parts_are_added_renamed_and_moved_along(self):
        self.dec('part', 'moving', '--name', 'Move a chat'); self.dec('part', 'moving', '--state', 'built'); self.dec('part', 'moving', '--name', 'Move it')
        self.assertIn('## moving | Move it | built\n## unsorted', D._read(self.page))
        self.assertIn('--name', self.dec('part', 'nope', '--state', 'built', ok=False)); self.dec('part', 'unsorted', '--name', 'x', ok=False)

    def test_file_as_new_and_as_a_replacement(self):
        self.dec('file', 'D1', 'looks', 'new'); self.dec('file', 'D2', 'looks', 'replaces', 'D1', '--why', 'The list says more.')
        self.assertEqual(self.book().history()[0]['replaced-by'], ['D2', 'The list says more.']); self.assertEqual(self.unsorted(), [])
        self.assertIn('already replaced by D2', self.dec('file', 'D1', 'looks', 'new', ok=False))

    def test_rows_of_a_ticked_list_can_be_filed_or_replaced_on_their_own(self):
        self.dec('part', 'moving', '--name', 'Move'); self.dec('file', 'D2/b', 'moving', 'new'); self.dec('file', 'D1', 'looks', 'replaces', 'D2/a', '--why', 'Newer.')
        b = self.book(); self.assertEqual([e['source'] for e in b.entries().values()], ['grow#Q-1', 'grow#L-1/b', 'grow#L-1/c'])
        self.assertEqual(b.history()[0]['plain'], 'What gets built → Row a is so. (ticked)')
        self.assertIn('no row z', self.dec('file', 'D2/z', 'looks', 'new', ok=False))

    def test_refusals_change_nothing(self):
        before = D._read(self.page)
        for args in (('D1', 'nope', 'new'), ('D9', 'looks', 'new'), ('D1', 'looks', 'replaces', 'D2'), ('D1', 'looks', 'replaces', '--why', 'x'), ('D1', 'looks', 'new', 'D2'),
                     ('D1', 'looks', 'replaces', 'D1', '--why', 'x'), ('D1', 'looks', 'new', '--text', 'x'), ('D1', 'unsorted', 'new'), ('D1', 'looks', 'settles', 'D2')):
            with self.subTest(args):
                self.dec('file', *args, ok=False); self.assertEqual(D._read(self.page), before)

    def test_a_part_that_would_be_too_long_must_be_split(self):
        self.chat('w' * 5800, 'v' * 3800, 'u' * 200)
        self.dec('part', 'everywhere', '--name', 'Everywhere'); self.dec('file', 'chat:00000000', 'looks', 'new'); before = D._read(self.page)
        for part, m in (('looks', 'chat:00000001'), ('everywhere', 'chat:00000001')):
            if part == 'everywhere':
                self.dec('file', m, part, 'new'); m, before = 'chat:00000002', D._read(self.page)
            err = self.dec('file', m, part, 'new', ok=False); self.assertIn('Split it', err); self.assertIn('4,000' if part == 'everywhere' else '6,000', err)
            self.assertEqual(D._read(self.page), before)

    def test_one_answer_longer_than_a_part_gets_a_part_of_its_own(self):
        long = 'word ' * 1300 + 'end'; spec = self.deck(question('Q-1', 'Which way?'), page=None)
        self.submit(spec, {'Q-1': {'v': 'wrote', 'text': long}}, '2026-12-26T18:00:00Z'); eid = self.unsorted()[-1]['id']
        self.dec('file', 'D2', 'looks', 'new'); err = self.dec('file', eid, 'looks', 'new', ok=False); self.assertIn(f'give {eid} a part of its own', err)
        self.dec('part', 'vision', '--name', 'His vision'); self.dec('file', eid, 'vision', 'new')
        self.assertEqual(self.book().part('vision')['entries'][0]['words'], long); self.assertEqual(D.check(spec)[0], [])
        self.chat('one more'); self.dec('file', 'chat:00000000', 'vision', 'new', ok=False)   # it stays alone there

    def test_ids_are_never_used_again(self):
        self.dec('file', 'D1', 'looks', 'replaces', 'D2', '--why', 'x'); self.submit(self.spec, {'Q-1': {'v': 'pick', 'pick': 'b'}}, '2026-12-26T18:00:00Z')
        self.assertEqual(list(self.book().entries()), ['D3'])

    def test_a_crash_between_the_two_files_loses_nothing(self):
        real, n = D._write, []

        def dies(path, text):
            if path == self.page:
                raise OSError('disk gone')
            real(path, text); n.append(path)
        with mock.patch.object(D, '_write', dies):
            self.dec('file', 'D1', 'looks', 'replaces', 'D2', '--why', 'x', ok=False)
        b = self.book(); self.assertTrue(n); self.assertEqual(list(b.entries()), ['D1', 'D2']); self.assertEqual(b.history(), [])

    def test_start_makes_a_page_and_never_replaces_one(self):
        self.dec('start', 'Grow', 'A goal.', ok=False); os.remove(self.page); self.assertIn('decisions start', self.dec('show', ok=False))
        self.dec('start', 'Grow', 'A goal.'); self.assertEqual(self.book().page['goal'], 'A goal.')


class FilesItself(Base):
    """What he only accepted needs no session: it goes under the part its step names, or the only part there is."""
    def where(self):
        return {e['source'].partition('#')[2]: p['id'] for p in self.book().page['parts'] for e in p['entries']}

    def test_with_one_part_only_his_words_and_changes_wait(self):
        spec = self.deck(question('Q-1', 'Which?'), question('Q-2', 'And?'), question('Q-3', 'Type.'), yesno('S-1', 'A.'), yesno('S-2', 'B.'), yesno('S-3', 'C.'), yesno('S-4', 'D.'),
                         rows('L-1', 'a', 'b'), rows('C-1', 'x', 'y'), question('Q-4', 'Pasted?'), question('Q-5', 'Blue or red?', settles=['D1']), page=ONE)
        log = self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a'}, 'Q-2': {'v': 'pick', 'pick': 'a', 'note': 'but blue'}, 'Q-3': {'v': 'wrote', 'text': 'mine'}, 'S-1': {'v': 'yes'}, 'S-2': {'v': 'no'}, 'S-3': {'v': 'other'},
                                 'S-4': {'v': 'other', 'dk': True}, 'L-1': {'v': 'other', 'ok': {'a': True}, 'changes': {'b': 'smaller'}}, 'C-1': {'v': 'yes', 'ok': {'x': True, 'y': True}, 'results': {}},
                                 'Q-4': {'v': 'pick', 'pick': 'a', 'attach': {'note': [{'path': 'p.png'}]}}, 'Q-5': {'v': 'pick', 'pick': 'a'}})
        self.assertEqual({k for k, p in self.where().items() if p == 'looks'}, {'Q-1', 'S-1', 'C-1/x+y'})
        self.assertRegex(log, r'filed by itself: D1, .* under looks'); self.assertRegex(log, r'to file: D2, D3')

    def test_an_answer_with_anything_of_his_on_it_waits_as_one_and_helpers_are_told(self):
        mark = {'marks': [{'pic': 'the picture', 'x': 1, 'y': 1, 'text': 'not here'}]}; pick = {'v': 'pick', 'pick': 'a'}
        for n, more in enumerate((mark, {'edits': {'k': {'from': 'a', 'to': 'b'}}}, {'marks': [{'pic': 'the picture', 'x': 1, 'y': 1, 'text': ''}]}, {'attach': {'note': [{'path': 'p.png'}]}}, {'note': 'blue'})):
            with self.subTest(more):
                spec = self.deck(question('Q-1', 'Which?', part='looks'), yesno('S-1', 'A.', part='looks'), question('Q-2', 'And?')); self.submit(spec, {'Q-1': {**pick, **more}, 'S-1': {'v': 'yes', **more}, 'Q-2': pick})
                self.assertEqual(set(self.where().values()), {'unsorted'})
                text = D.deliver(self.page, ['looks']); ids = [e['id'] for e in self.unsorted()]
                self.assertRegex(text.split('## looks')[0], r'NOT FILED YET[^\n]* looks: ' + ', '.join(ids[:-1]) + r'; part not known: ' + ids[-1] + r'\. [^\n]*decisions show \S+ unsorted')
        self.dec('file', ','.join(ids), 'looks', 'new'); self.assertNotIn('NOT FILED', D.deliver(self.page, ['looks'])); self.assertNotIn('For the part', D._read(self.page))
        spec = self.deck(rows('L-1', 'a', 'b'), page=ONE); self.submit(spec, {'L-1': {'v': 'other', 'ok': {'a': True}, 'changes': {'b': 'smaller'}}}); self.assertEqual(set(self.where().values()), {'unsorted'})
        self.assertIn('for looks: D1, D2.', D.deliver(self.page))

    def test_a_step_or_its_page_names_the_part(self):
        spec = self.deck(question('Q-1', 'Which?', part='other'), question('Q-2', 'And?'), question('Q-3', 'More?', part='nope')); spec['steps'][0]['part'] = 'looks'
        a = {q: {'v': 'pick', 'pick': 'a'} for q in ('Q-1', 'Q-2', 'Q-3')}; self.submit(spec, a)
        self.assertEqual(self.where(), {'Q-1': 'other', 'Q-2': 'looks', 'Q-3': 'unsorted'}); self.assertNotIn('Only accepted', D._read(self.page).split('## unsorted')[0])
        self.assertTrue(any('Q-3' in e and 'no part "nope"' in e for e in D.check(spec)[0]))
        spec['steps'][3]['part'] = 'other'; self.assertEqual(D.check(spec)[0], []); self.assertEqual(self.where()['Q-3'], 'other')   # named later: the next build files it
        self.submit(spec, a); self.assertEqual(len(self.book().entries()), 3)

    def test_an_answer_that_replaces_one_goes_where_that_was_and_a_possible_clash_waits(self):
        spec = self.deck(question('Q-1', 'Which?'), rows('L-1', 'a', 'b')); self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a'}, 'L-1': {'v': 'other', 'ok': {}, 'note': 'all smaller'}})
        self.dec('file', 'D1,D2', 'looks', 'new'); self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'b'}, 'L-1': {'v': 'other', 'ok': {'a': True}}}, '2026-12-26T18:00:00Z')
        self.assertEqual(self.where(), {'Q-1': 'looks', 'L-1': 'looks', 'L-1/a': 'unsorted'})

    def test_a_full_part_keeps_it_waiting(self):
        spec = self.deck(yesno('S-1', 'A.', changed='w' * 5900), yesno('S-2', 'B.', changed='v' * 900), page=ONE); self.submit(spec, {'S-1': {'v': 'yes'}, 'S-2': {'v': 'yes'}})
        self.assertEqual(sorted(self.where().values()), ['looks', 'unsorted'])


class Chat(Base):
    def setUp(self):
        super().setUp(); self.spec = self.deck()

    def test_only_what_he_typed_counts(self):
        meta = said(90, 'x', isMeta=True)
        path = self.chat('make it blue', said(1, 'while you work', origin=None), meta, said(2, 'x', origin={'kind': 'peer'}), said(3, 'x', origin={'kind': 'task-notification'}, promptSource='system'),
                         said(4, 'x', isCompactSummary=True, origin=None), said(5, 'x', isSidechain=True), said(6, [{'type': 'tool_result', 'content': 'x'}]),
                         said(7, '<task-notification>x', origin=None), said(8, '<local-command-stdout>x', origin=None), said(9, 'Stop hook feedback: x', origin=None),
                         said(10, [{'type': 'text', 'text': '[Request interrupted by user]'}], origin=None), said(11, 'This session is being continued from', origin=None),
                         said(12, 'keep me<system-reminder>x</system-reminder>'), said(13, [{'type': 'text', 'text': 'with a picture'}, {'type': 'image'}]),
                         said(14, '<command-name>/idea-intake</command-name>\n<command-args>i wanna fly</command-args>', origin=None), said(15, '<command-name>/compact</command-name><command-args></command-args>', origin=None),
                         {'type': 'attachment', 'uuid': 'aaaaaaaa-1', 'timestamp': '2026-12-25T18:00:00Z', 'attachment': {'type': 'queued_command', 'commandMode': 'prompt', 'origin': {'kind': 'human'}, 'prompt': 'sent mid-turn'}},
                         {'type': 'attachment', 'uuid': 'aaaaaaaa-2', 'attachment': {'type': 'queued_command', 'commandMode': 'prompt', 'isMeta': True, 'origin': {'kind': 'peer'}, 'prompt': 'x'}},
                         {'type': 'attachment', 'uuid': 'aaaaaaaa-3', 'attachment': {'type': 'queued_command', 'commandMode': 'task-notification', 'prompt': 'x'}},
                         {'type': 'attachment', 'uuid': 'aaaaaaaa-4', 'attachment': {'type': 'hook_additional_context', 'content': ['"user" x']}},
                         {'type': 'assistant', 'uuid': 'aaaaaaaa-5', 'message': {'role': 'assistant', 'content': '"user" x'}})
        write(path, D._read(path) + '{"type":"user", broken\n')
        self.assertEqual([m['text'] for m in D.his_messages(path)], ['make it blue', 'while you work', 'keep me', 'with a picture', 'i wanna fly', 'sent mid-turn'])

    def popup(self, i, answers, notes=None, multi=False, **over):
        labels = ['Blue', 'Red, dark', 'Red']
        qs = [{'question': q, 'header': 'h', 'multiSelect': multi, 'options': [{'label': x, 'description': 'd'} for x in labels]} for q in answers]
        r = {'questions': qs, 'answers': answers, 'annotations': {q: {'notes': n} for q, n in (notes or {}).items()}, **over}
        return said(i, [{'type': 'tool_result', 'tool_use_id': 't', 'content': 'Your questions have been answered: ...'}], origin=None, promptSource=None, toolUseResult=r)

    def test_answers_to_a_popup_are_his_one_message_a_question(self):
        self.chat(self.popup(1, {'Which colour?': 'Red, dark', 'How big?': 'as big as\na barn', 'Where?': 'Blue'}, {'Where?': 'but not on top'}),
                  self.popup(2, {'Which ones?': 'Red, dark, Blue'}, multi=True), self.popup(3, {'And these?': 'Blue, maybe pink'}, multi=True),
                  self.popup(4, {'Gone?': 'Blue'}, afkTimeoutMs=60000), self.popup(5, {'Yes?': 'Blue'}, response='ask me later'), self.popup(6, {}))
        got = [(m['id'].replace('-0000-4000-8000-000000000000', ''), m['plain'], m['words']) for m in D.his_messages(D.find_transcript()[0])]
        self.assertEqual(got, [('00000001/1', 'Which colour? He picked: Red, dark (picked)', None), ('00000001/2', 'How big? He wrote his own answer.', 'as big as\na barn'),
                               ('00000001/3', 'Where? He picked: Blue', 'but not on top'), ('00000002', 'Which ones? He picked: Red, dark, Blue (picked)', None),
                               ('00000003', 'And these? He wrote his own answer.', 'Blue, maybe pink'), ('00000005/1', 'Yes? He picked: Blue (picked)', None),
                               ('00000005/2', 'Below the questions in a pop-up: He wrote this.', 'ask me later')])
        out = self.dec('chat'); self.assertIn('chat:00000001/2 | 2026-12-25\nHow big?', out); self.assertIn('--through 00000005/2', out)
        self.dec('file', 'chat:00000001', 'looks', 'new', ok=False)
        self.dec('file', 'chat:00000001/1', 'looks', 'new'); self.dec('file', 'chat:00000001/2', 'looks', 'new', '--about', 'the kite')
        e = self.book().entries(); self.assertEqual((e['D1']['plain'], e['D1']['words']), ('Which colour? He picked: Red, dark (picked)', None))
        self.assertEqual((e['D2']['plain'], e['D2']['words'], e['D2']['source'][-3:]), ('the kite: How big? He wrote his own answer.', 'as big as\na barn', '0/2'))
        self.assertIn('not an exact piece', self.dec('file', 'chat:00000002', 'looks', 'new', '--text', 'Red', ok=False))
        out = self.dec('chat'); self.assertNotIn('00000001/1', out); self.assertIn('00000001/3', out)
        self.assertIn('3 marked as looked at; 2 left', self.dec('rest', '--through', '00000003'))

    def test_what_he_says_while_refusing_a_step_is_his(self):
        no = D.DECLINED + ' The tool use was rejected (eg. if it was a file edit, the new_string was NOT written to the file). '
        note = "\n\nNote: The user's next message may contain a correction or preference. Pay close attention."
        def result(i, text, err=True, **over):
            return said(i, [{'type': 'tool_result', 'tool_use_id': 't', 'is_error': err, 'content': text}], origin=None, promptSource=None, **over)
        told = no + 'To tell you how to proceed, the user said:\n'
        path = self.chat(result(1, told + 'not there,\n\nput it left' + note), result(2, told + 'no note'), result(3, no + 'STOP what you are doing and wait.' + note),
                         result(4, told + 'x', err=False), result(5, 'a file with: ' + told + 'x'), result(6, told + 'x', isSidechain=True), result(7, [{'type': 'text', 'text': told + 'in a list'}]))
        self.assertEqual([m['words'] for m in D.his_messages(path)], ['not there,\n\nput it left', 'no note', 'in a list'])
        self.dec('file', 'chat:00000001', 'looks', 'new'); e = self.book().entries()['D1']
        self.assertEqual((e['plain'], e['words']), ('Said while refusing a step.', 'not there,\n\nput it left'))

    def test_use_ties_the_chat_and_none_unties_it(self):
        self.chat('hi', 'ho'); sid = os.environ['CLAUDE_CODE_SESSION_ID']
        self.dec('rest', '--through', '00000000'); self.assertIn('tied to "Grow"', self.dec('use'))
        s = D.read_state(sid); self.assertEqual((s['page'], s['deck']), (self.page, self.path)); self.assertIn(self.page, s['looked'])
        self.assertEqual(self.cli('decisions', 'use', '--none')[0], 0); self.assertEqual(list(D.read_state(sid)), ['looked'])
        os.environ['CLAUDE_CODE_SESSION_ID'] = 'other'; self.cli('decisions', 'use', self.d); self.assertNotIn('deck', D.read_state('other'))
        self.cli('decisions', 'use', '--none'); self.assertEqual(D.read_state('other'), {})
        for args in ((), (self.d, '--none'), (self.tmp,)):
            self.assertEqual(self.cli('decisions', 'use', *args)[0], 1)
        os.environ['CLAUDE_CODE_SESSION_ID'] = ''; self.assertIn('no chat to tie', self.dec('use', ok=False))

    def test_list_file_and_mark_the_rest(self):
        self.chat('make it blue\nand round', 'ok', 'thanks', 'one more')
        out = self.dec('chat'); self.assertIn('chat:00000000 | 2026-12-25\nmake it blue\nand round', out); self.assertIn('--through 00000003', out)
        self.dec('file', 'chat:00000000', 'looks', 'new', '--about', 'the button')
        e = self.book().entries()['D1']; self.assertEqual((e['words'], e['plain'], e['source']), ('make it blue\nand round', 'Said in chat, about: the button', 'chat:00000000-0000-4000-8000-000000000000'))
        self.assertIn('2 marked as looked at; 1 left', self.dec('rest', '--through', '00000002')); self.assertNotIn('thanks', self.dec('chat'))
        self.assertIn('already filed as D1', self.dec('file', 'chat:00000000', 'looks', 'new', ok=False))
        self.dec('rest', '--through', '00000003'); self.assertIn('every chat message', self.dec('chat'))

    def test_a_piece_of_a_message_must_be_exact(self):
        self.chat('Long story. make it "blue", ok? The end.')
        self.assertIn('not an exact piece', self.dec('file', 'chat:00000000', 'looks', 'new', '--text', 'Make it "blue"', ok=False))
        self.dec('file', 'chat:00000000', 'looks', 'new', '--text', 'make it "blue"'); self.assertEqual(self.book().entries()['D1']['words'], 'make it "blue"')
        self.assertIn('no message of his', self.dec('file', 'chat:99999999', 'looks', 'new', ok=False))

    def test_a_new_page_needs_the_first_message_about_it_and_says_what_it_left_out(self):
        os.remove(self.page); self.chat('fix the engine', 'let me pin a chat', 'ok go')
        err = self.dec('start', 'Pin', 'Pin a chat.', ok=False); self.assertFalse(os.path.exists(self.page))
        self.assertIn('chat:00000000 | fix the engine', err); self.assertIn('chat:00000001 | let me pin a chat', err); self.assertIn('--from <id>', err)
        out = self.dec('start', 'Pin', 'Pin a chat.', '--from', '00000002'); self.assertIn('2 earlier messages of his in this chat are left out', out); self.assertIn('let me pin a chat', out)
        out = self.dec('chat'); self.assertIn('ok go', out); self.assertNotIn('fix the engine', out); self.assertIn('2 earlier messages', out)
        self.assertTrue(any('2 earlier messages' in w for w in D.check(self.spec)[1]))
        self.assertIn('fix the engine', self.dec('chat', '--all')); self.assertIn('pin a chat', self.dec('chat', '--from', '00000001'))
        out = self.dec('chat'); self.assertIn('let me pin a chat', out); self.assertIn('1 earlier message of his', out); self.assertNotIn('2026-12-25\nfix the engine', out)
        self.dec('rest', '--through', '00000002'); self.assertEqual(D.check(self.spec)[0], []); self.dec('chat', '--from', '99999999', ok=False)
        self.dec('chat', '--from', '00000000'); out = self.dec('chat'); self.assertIn('fix the engine', out); self.assertNotIn('left out', out)

    def test_a_long_chat_shows_the_recent_messages_and_all_on_request(self):
        os.remove(self.page); self.chat(*[f'message {n}' for n in range(30)])
        err = self.dec('start', 'Pin', 'Pin a chat.', ok=False); self.assertIn('| message 29', err); self.assertNotIn('| message 3\n', err); self.assertIn('10 older', err)
        self.assertIn('| message 3\n', self.dec('start', 'Pin', 'Pin a chat.', '--all', ok=False)); self.assertFalse(os.path.exists(self.page))

    def test_the_start_can_be_named_with_the_page_and_a_chat_without_one_is_asked_about_all(self):
        os.remove(self.page); self.chat('fix the engine', 'let me pin a chat', 'ok go'); self.dec('start', 'Pin', 'Pin a chat.', '--from', '00000001')
        self.assertIn('let me pin', self.dec('chat')); self.assertIn('1 earlier message of his', self.dec('chat'))
        self.chat('another', 'chat', sid='22222222-aaaa-bbbb-cccc-000000000000'); self.assertIn('another', self.dec('chat'))

    def test_what_is_left_of_a_message_filed_in_part_must_be_filed_or_passed_over(self):
        self.chat('Make the header blue. Also never sync photos.', 'Red. Red.', 'thanks')
        self.assertIn('Left of that message: "Also never sync photos."', self.dec('file', 'chat:00000000', 'looks', 'new', '--text', 'Make the header blue.'))
        out = self.dec('chat'); self.assertIn('filed in part as D1; what is left:\nAlso never sync photos.', out); self.assertNotIn('Make the header', out)
        self.assertIn('what is left after D1: "Also never', D.check(self.spec)[0][0])
        self.assertNotIn('Left of', self.dec('file', 'chat:00000000', 'looks', 'new', '--text', 'Also never sync photos')); self.assertNotIn('sync', self.dec('chat'))   # a full stop is not a decision
        self.dec('file', 'chat:00000001', 'looks', 'new', '--text', 'Red'); self.assertIn('what is left:\n. Red.', self.dec('chat'))
        self.dec('rest', '--through', '00000002'); self.assertEqual(D.check(self.spec)[0], [])

    def test_another_chat_can_be_given_by_path(self):
        path = self.chat('from there', on=False); self.assertIn('--transcript', self.dec('chat', ok=False))
        self.assertIn('from there', self.dec('chat', '--transcript', path)); self.dec('file', 'chat:00000000', 'looks', 'new', '--transcript', path)


class Build(Base):
    def test_the_build_waits_for_filing_and_for_chat_and_says_the_command(self):
        spec = self.deck(question('Q-1', 'Which way?'), question('Q-2', 'And then?')); self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a'}}); self.chat('make it blue')
        code, _, err = self.cli('build', self.path); self.assertEqual(code, 1); self.assertFalse(os.path.exists(os.path.join(self.d, 'grow.html')))
        self.assertIn('decisions show', err); self.assertIn('decisions file', err); self.assertIn('decisions chat', err); self.assertIn('make it blue', err)
        self.dec('file', 'D1', 'looks', 'new'); self.dec('rest', '--through', '00000000')
        code, _, err = self.cli('build', self.path); self.assertEqual(code, 0, err)
        s = json.loads(D._read(D.state_file(os.environ['CLAUDE_CODE_SESSION_ID'])))
        self.assertEqual((s['page'], s['deck']), (self.page, self.path)); self.assertIn(self.page, s['looked'])

    def test_no_chat_record_only_warns(self):
        spec = self.deck()
        for sid in ('', 'not-there'):
            os.environ['CLAUDE_CODE_SESSION_ID'] = sid; errs, warns = D.check(spec); self.assertEqual(errs, []); self.assertIn('not checked', warns[0])

    def test_serving_without_a_build_never_refuses_and_remembers_the_chat(self):
        spec = self.deck(); self.submit(spec, {'Q-1': {'v': 'pick', 'pick': 'a'}}); self.chat('make it blue'); write(os.path.join(self.d, 'grow.html'), '<p>')
        code, _, err = self.cli('serve', self.path, '--no-build', '--timeout', '0'); self.assertEqual(code, 2, err)
        self.assertEqual(D.read_state(os.environ['CLAUDE_CODE_SESSION_ID'])['page'], self.page)

    def test_a_clash_needs_an_open_question_and_then_his_answer_filed(self):
        self.deck(); self.chat('make it blue', 'make it red')
        self.dec('file', 'chat:00000000', 'looks', 'new'); self.dec('file', 'chat:00000001', 'looks', 'clash', 'D1', '--why', 'Two colours.')
        self.assertIn('"settles": ["D2"]', D.check(load_spec(self.path))[0][0])
        spec = self.deck(question('Q-1', 'Blue or red?', settles=['D2']), page=None); self.assertEqual(D.check(spec)[0], [])
        a = {'Q-1': {'v': 'pick', 'pick': 'a'}}; self.submit(spec, a)
        write(answers_path(spec), json.dumps({'deck': 'grow', 'submitted': '2026-12-25T18:00:00Z', 'answers': a}))
        self.assertTrue(any('he has answered' in e for e in D.check(spec)[0]))
        page = D._read(self.page); self.dec('file', 'D3', 'looks', 'settles', 'D2'); self.assertEqual((D.check(spec)[0], len(self.book().entries())), ([], 3))
        write(self.page, page); self.dec('file', 'D3', 'looks', 'replaces', 'D1', '--why', 'He chose.')
        self.assertEqual(D.check(spec)[0], []); self.assertNotIn('clash', self.book().entries()['D2'])

    def test_a_part_grown_too_long_by_hand_stops_the_build(self):
        spec = self.deck(page=START.replace('## unsorted', '- D1 | 2026-12-25 | chat:x | pic: none\n  Long.\n  > ' + 'w' * 3000 + '\n- D2 | 2026-12-25 | chat:y | pic: none\n  Long.\n  > ' + 'w' * 3000 + '\n## unsorted')); self.assertIn('Split it', D.check(spec)[0][0])


@unittest.skipUnless(REAL, 'the agent-workflow deck is not in this checkout')
class RealExample(Base):
    def test_his_third_answers_become_a_page(self):
        for f in glob.glob(os.path.join(REAL, 'agent-workflow*.json')):
            shutil.copy(f, self.d)
        # The deck keeps growing; these answers belong to the version he was shown.
        self.path = os.path.join(self.d, 'agent-workflow.json'); shutil.copy(os.path.join(self.d, 'agent-workflow.as-built.2066eef4d38a.json'), self.path); spec = load_spec(self.path); state = json.loads(D._read(os.path.join(self.d, 'agent-workflow.answers.202612250821.json')))
        write(self.page, START); D.copy_submit(spec, state, lambda m: None)
        words = [e['words'] for e in self.unsorted() if e['words']]
        self.assertEqual(sorted(words), sorted([*state['answers']['L-decide']['changes'].values(), state['pageNotes']['P-mesh']])); self.assertEqual(len(self.unsorted()), 10)

    def test_the_mesh_pages_come_back_byte_for_byte(self):
        folder = os.path.join(REAL, 'trial', 'mesh')
        if not os.path.exists(os.path.join(folder, 'decisions.md')):
            self.skipTest('no trial page')
        page, past = (D._read(os.path.join(folder, n)) for n in ('decisions.md', 'decisions-history.md'))
        self.assertEqual(D.page_text(D.parse_page(page)), page); self.assertEqual(D.history_text(*D.parse_history(past)), past)


if __name__ == '__main__':
    unittest.main()
