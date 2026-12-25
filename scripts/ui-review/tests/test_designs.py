"""What a feature's growing deck must show about its goal, its rows and its designs (deck/designs.py): the refusals, which decks
they apply to, the alternatives left in the app, and the finished screen compared with the approved one."""
import itertools
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import importlib.util                                                  # noqa: E402

from deck import designs, helpers                                           # noqa: E402
from deck.boxes import diff_regions                                    # noqa: E402
from deck.build import build_page                                      # noqa: E402
from deck.gate import check_gate                                       # noqa: E402
from deck.shotmark import _with_mark                                   # noqa: E402
from deck.spec import load_spec, row_of_pic, validate                              # noqa: E402

_s = importlib.util.spec_from_file_location('review_cards', os.path.join(os.path.dirname(HERE), 'review-cards.py'))
cli = importlib.util.module_from_spec(_s)
_s.loader.exec_module(cli)

HEAD = {'Q-1': 'How the list looks', 'Q-2': 'The list in every state', 'L-1': 'What the list does', 'L-2': 'More about the list', 'L-9': 'What changed while building'}
MOMENT = map(str, itertools.count())   # when each picture was taken: a real retake of an unchanged screen differs in this
STATES = ['loading', 'empty', 'error', 'offline', 'phone']


def page(i, stage):
    return {'id': i, 'page': f'A {stage} page', 'intro': 'Answer these.', 'stage': stage}


def words(i, **kw):
    return {'id': i, 'words': True, 'surface': 'Chats', 'path': 'The chat list', 'headline': HEAD[i], **kw}


def pick(**kw):
    return words('Q-1', today='It is one way.', problem='That is slow.', proposal='Draw it another way.', **{'in_app': ['chatListDesign'], **kw}, variants=[
        {'id': k, 'label': f'Design {k}', 'summary': 'Drawn.', 'picture': f'{k}.png', 'shows': 'proposed'} for k in ('a', 'b')])


def states(**kw):
    return words('Q-2', states_of='Q-1', screens=[{'picture': 'a.png', 'label': 'With chats', 'shows': 'proposed'}]
                 + [{'picture': f'{s}.png', 'state': s, 'shows': 'proposed'} for s in STATES if s != 'offline'],
                 cannot={'offline': 'It only reads this computer.'}, **kw)


def rows(i='L-1', **kw):
    return words(i, calls=[{'id': 'r', 'call': 'The list is wider.', 'when': 'When you open a chat', 'then': 'Long names fit.', **kw}])


CHANGED = words('L-9', list='changed-while-building', calls=[{'id': 'c', 'call': 'Built as drawn.', 'why': 'Nothing had to change.', 'built': 'as planned'}])


class Case(unittest.TestCase):
    REAL_HELPERS = False   # test_helpers.py covers what the two design helpers leave behind

    def setUp(self):
        if not self.REAL_HELPERS:
            p = mock.patch.object(helpers, 'problems', lambda spec, info: ([], []))
            p.start()
            self.addCleanup(p.stop)
        self.tmp = tempfile.mkdtemp()
        self.app = os.path.join(self.tmp, 'app')
        os.makedirs(os.path.join(self.app, 'desktop', 'src'))
        self.git('init', '-q')
        self.code("export const design = new URLSearchParams(location.search).get('chatListDesign');")
        for n, p in enumerate(['a', 'b', 'new', 'loading', 'empty', 'error', 'phone', 'f-loading', 'f-empty', 'f-error', 'f-phone']):
            self.shot(p, '#223344' if n != 1 else '#443322')
        os.environ['YOUCODED_DECISIONS_STATE'] = os.path.join(self.tmp, 'state')

    def git(self, *a):
        subprocess.run(['git', '-C', self.app, '-c', 'user.name=t', '-c', 'user.email=t@t', *a], check=True, capture_output=True)

    def code(self, text):
        with open(os.path.join(self.app, 'desktop', 'src', 'ChatList.tsx'), 'w') as f:
            f.write(text)

    def shot(self, name, colour='#223344', draw=None, size='80x60', mistakes=(), checks=0, label=None):
        p = os.path.join(self.tmp, name + '.png')
        subprocess.run(['magick', '-size', size, 'xc:' + colour, *(['-fill', 'white', '-draw', draw] if draw else []), 'PNG24:' + p], check=True)
        with open(p, 'rb') as f:
            raw = f.read()
        with open(p, 'wb') as f:
            f.write(_with_mark(raw, {'by': 'shoot', 'screen': 'chat', 'theme': 'light', 'taken': next(MOMENT), **(label or {}), **({'checks': {'v': 1, 'mistakes': list(mistakes)} if checks == 0 else checks} if checks is not None else {})}))

    def spec(self, steps, stage='design', **kw):
        return {'title': 'D', 'key': 'd', 'out': 'd.html', 'themes': ['midnight'], 'grows': True, 'tag': 'feature', 'stage': stage, 'live': {'worktree': self.app},
                'goal': 'Find any chat in one press.', 'parts': [{'name': 'The list', 'state': 'built'}, {'name': 'Search', 'state': 'current'}, {'name': 'Filters', 'state': 'planned'}], 'steps': steps, **kw}

    def load(self, spec):
        self.path = os.path.join(self.tmp, 'd.json')
        with open(self.path, 'w') as f:
            json.dump(spec, f)
        return load_spec(self.path)

    def check(self, spec):
        s = self.load(spec)
        self.assertEqual(validate(s)[0], [])
        return designs.check(s)

    def has(self, errs, text):
        self.assertTrue(any(text in e for e in errs), errs)

    def cli(self, *a):
        out, err = StringIO(), StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            code = cli.main(list(a))
        return code, out.getvalue() + err.getvalue()

    def answer(self, spec, answers, stamp='20261201'):
        """Build it for real, then answer that build."""
        self.load(spec)
        code, said = self.cli('build', self.path)
        self.assertEqual(code, 0, said)
        with open(os.path.join(self.tmp, 'd.html')) as f:
            built = json.loads(designs.BUILT_RE.search(f.read())[1])
        with open(os.path.join(self.tmp, f'd.answers.{stamp}.json'), 'w') as f:
            json.dump({'deck': 'd', 'submitted': f'{stamp[:4]}-{stamp[4:6]}-{stamp[6:]}T10:00:00Z', 'built': built, 'answers': answers}, f)

    def approved(self):
        """He picked a design, then said yes to its states."""
        self.answer(self.spec([page('P-1', 'design'), pick()]), {'Q-1': {'v': 'pick', 'pick': 'a'}})
        self.answer(self.spec([page('P-1', 'design'), pick(), states()]), {'Q-2': {'v': 'yes'}}, '20261202')

    def after(self, **row):
        row = {'approved': 'Q-2', 'finished': {'With chats': 'new.png', 'Loading': 'f-loading.png', 'Empty': 'f-empty.png', 'Something went wrong': 'f-error.png', 'On a phone': 'f-phone.png'}, **row}
        return self.spec([page('P-1', 'design'), pick(), states(), page('P-2', 'after'), rows(**{k: v for k, v in row.items() if v is not None}), CHANGED], 'after')


class WhichDecks(Case):
    BAD = words('L-1', calls=[{'id': 'r', 'call': 'The list is wider.', 'why': 'Names were cut.'}])

    def bad(self, **kw):
        s = self.spec([page('P-1', 'design'), self.BAD], **kw)
        del s['goal'], s['parts']
        return s

    def test_a_new_deck_is_held_to_the_rules(self):
        self.has(self.check(self.bad())[0], 'goal')

    def test_a_deck_built_before_the_rules_keeps_building_and_stays_that_way(self):
        with open(os.path.join(self.tmp, 'd.html'), 'w') as f:
            f.write('<script>const DECK={"built": {"at": "2026-12-01T09:00:00Z", "ids": ["L-1"]}};</script>')
        self.load(self.bad())
        for _ in range(2):
            self.assertEqual(self.cli('build', self.path)[0], 0)

    def test_an_old_answers_file_is_enough_when_the_page_is_gone(self):
        with open(os.path.join(self.tmp, 'd.answers.json'), 'w') as f:
            json.dump({'deck': 'd', 'built': {'at': '2026-12-01T09:00:00Z'}, 'answers': {}}, f)
        self.assertEqual(self.check(self.bad()), ([], []))

    def test_a_new_deck_stays_new_after_its_first_build(self):
        self.answer(self.spec([page('P-1', 'design'), rows()]), {'L-1': {'v': 'yes', 'ok': {'r': True}}})
        self.has(self.check(self.spec([page('P-1', 'design'), rows(), words('L-2', calls=self.BAD['calls'])]))[0], 'L-2/r: say when')


class WhichCardIsADesign(Case):
    """Told by the stage and the kind of card: the label he reads on a picture is easy to get wrong on a design made in the app."""
    def test_options_called_built_or_today_are_still_designs(self):
        for labels in (('built', 'built'), ('today', 'proposed'), ('today', 'built')):
            q = pick()
            for o, shows in zip(q['variants'], labels):
                o['shows'] = shows
            del q['in_app']
            self.has(self.check(self.spec([page('P-1', 'design'), q]))[0], 'in_app names')

    def test_a_design_called_built_needs_its_states(self):
        q = words('Q-1', screens=[{'picture': 'a.png', 'label': 'The list', 'shows': 'built'}])
        self.answer(self.spec([page('P-1', 'design'), q]), {'Q-1': {'v': 'yes'}})
        self.code('')
        self.has(self.check(self.spec([page('P-1', 'design'), q, page('P-2', 'before'), rows()], 'before'))[0], 'not approved yet')

    def test_a_finished_screen_after_the_build_is_not(self):
        q = words('Q-1', screens=[{'picture': 'a.png', 'label': 'The list', 'shows': 'built'}])
        self.assertFalse(designs.is_design(q, 'after'))
        self.assertTrue(designs.is_design(q, 'design'))

    def test_not_the_app_does_not_hide_a_real_screenshot(self):
        q = pick()
        del q['in_app']
        s = self.spec([page('P-1', 'design'), q], not_the_app='rough drawings on paper')
        self.has(self.check(s)[0], 'in_app names')
        for k in 'ab':
            subprocess.run(['magick', '-size', '80x60', 'xc:#123', os.path.join(self.tmp, k + '.png')], check=True)
        self.assertEqual(self.check(s)[0], [])
        self.assertEqual(designs.not_app_pictures(self.load(s)), {'why': 'rough drawings on paper', 'files': ['a.png', 'b.png']})

    def test_visual_is_satisfied_by_pictures_side_by_side(self):
        two = [{'picture': 'a.png', 'label': 'The list', 'shows': 'proposed'}]
        self.assertEqual(validate(self.load(self.spec([page('P-1', 'design'), words('Q-1', visual=True, screens=two), rows(visual=True, screens=two)])))[0], [])
        self.has(validate(self.load(self.spec([page('P-1', 'design'), rows(visual=True)])))[0], 'flagged visual')


class Overview(Case):
    def page_data(self, spec):
        s = self.load(spec)
        html = build_page(s, {})[0]
        return json.loads(html.split('const DECK=')[1].split(';</script>')[0])['grows'].get('overview')

    def test_goal_and_parts_typed_in_the_deck(self):
        self.assertEqual(self.page_data(self.spec([page('P-1', 'design'), rows()])),
                         {'goal': 'Find any chat in one press.', 'done': ['The list'], 'now': ['Search'], 'next': ['Filters']})

    def test_the_decisions_page_is_read_instead_and_never_typed_twice(self):
        with open(os.path.join(self.tmp, 'decisions.md'), 'w') as f:
            f.write('# Chats\nGoal: Never lose a chat.\n## everywhere | Everywhere | current\n## list | The chat list | built\n## find | Finding one | planned\n## unsorted | Not filed yet | current\n')
        s = self.spec([page('P-1', 'design'), rows()])
        self.has(self.check(s)[0], 'take them out of the deck')
        del s['goal'], s['parts']
        self.assertEqual(self.check(s)[0], [])
        self.assertEqual(self.page_data(s), {'goal': 'Never lose a chat.', 'done': ['The chat list'], 'now': [], 'next': ['Finding one']})


class Rows(Case):
    def errs(self, *steps):
        return self.check(self.spec([page('P-1', 'design'), *steps]))[0]

    def test_a_row_says_when_and_what_changes(self):
        self.assertEqual(self.errs(rows()), [])
        self.assertEqual(self.errs(rows(more={'today': 'Names are cut short.', 'change': 'They fit.'})), [])
        self.has(self.errs(words('L-1', calls=[{'id': 'r', 'call': 'Wider.', 'why': 'Names were cut.'}])), 'L-1/r: say when a person runs into this')

    def test_facts_checks_and_records_are_not_asked_for_it(self):
        self.assertEqual(self.errs(
            words('L-1', context=True, calls=[{'id': 'r', 'call': 'The list is stored here.', 'why': 'A fact.'}]),
            words('L-2', calls=[{'id': 'r', 'call': 'A reviewer reads it.', 'why': 'Rules.', 'result': 'pass'}]), CHANGED), [])

    def test_when_and_then_go_together_and_replace_why(self):
        for bad in ({'then': None}, {'why': 'Because.'}):
            s = self.spec([page('P-1', 'design'), rows()])
            s['steps'][1]['calls'][0].update(bad)
            self.assertTrue(validate(self.load(s))[0])


class Screens(Case):
    def test_steps_side_by_side_on_a_question_an_option_and_a_row(self):
        two = [{'picture': 'a.png', 'label': 'Press the gear', 'shows': 'today'}, {'picture': 'b.png', 'label': 'Pick a chat', 'shows': 'proposed'}]
        s = self.spec([page('P-1', 'design'), rows(screens=two, in_order=True)])
        self.assertEqual(self.check(s)[0], [])
        for bad, why in (({'picture': 'gone.png'}, 'does not exist'), ({'label': ''}, 'label says'), ({'shows': None}, 'shows is'), ({'state': 'broken'}, 'state is one of')):
            s['steps'][1]['calls'][0]['screens'] = [two[0], {**two[1], **bad}]
            self.has(self.check(s)[0], why)


    def test_an_area_drawn_on_any_of_a_rows_pictures_belongs_to_that_row(self):
        st = rows()
        for pic in ('row r', 'row r before', 'row r screen 2', 'row r approved 1', 'row r finished 1'):
            self.assertEqual(row_of_pic(st, pic)['id'], 'r', pic)


class States(Case):
    def test_a_states_card_shows_all_five_or_says_why_one_cannot_happen(self):
        ok = [page('P-1', 'design'), pick(), states()]
        self.assertEqual(self.check(self.spec(ok))[0], [])
        ok[2].pop('cannot')
        self.has(self.check(self.spec(ok))[0], 'Missing: offline')

    def test_the_normal_look_is_shown_too(self):
        s = states()
        del s['screens'][0]
        self.has(self.check(self.spec([page('P-1', 'design'), pick(), s]))[0], 'as it normally looks')

    def test_a_picked_design_is_only_a_warning_until_the_stage_moves_on(self):
        self.answer(self.spec([page('P-1', 'design'), pick()]), {'Q-1': {'v': 'pick', 'pick': 'a'}})
        errs, warns = self.check(self.spec([page('P-1', 'design'), pick(), rows()]))
        self.assertEqual(errs, [])
        self.has(warns, 'not approved yet')
        self.code('')
        self.has(self.check(self.spec([page('P-1', 'design'), pick(), page('P-2', 'before'), rows()], 'before'))[0], 'not approved yet')

    def test_seen_and_approved_lets_it_move_on(self):
        self.approved()
        self.code('')
        self.assertEqual(self.check(self.spec([page('P-1', 'design'), pick(), states(), page('P-2', 'before'), rows()], 'before'))[0], [])

    def test_a_no_to_the_states_is_not_approval(self):
        self.answer(self.spec([page('P-1', 'design'), pick()]), {'Q-1': {'v': 'pick', 'pick': 'a'}})
        self.answer(self.spec([page('P-1', 'design'), pick(), states()]), {'Q-2': {'v': 'no'}}, '20261202')
        self.code('')
        s = self.spec([page('P-1', 'design'), pick(), states(resolved='Taken out.'), page('P-2', 'before'), rows()], 'before')
        self.has(self.check(s)[0], 'not approved yet')


class Replaced(Case):
    """The latest design he approved stands for the ones before it."""
    def move_on(self, *steps):
        self.code('')
        return self.check(self.spec([page('P-1', 'design'), *steps, page('P-2', 'before'), rows()], 'before'))[0]

    def other_then_redraw(self, **redraw):
        self.answer(self.spec([page('P-1', 'design'), pick()]), {'Q-1': {'v': 'other', 'note': 'make it a menu'}})
        again = words('L-2', screens=[{'picture': 'new.png', 'label': 'As a menu', 'shows': 'proposed'}], **redraw)
        first = pick(resolved='Drawn as a menu.')
        self.answer(self.spec([page('P-1', 'design'), first, again]), {'L-2': {'v': 'yes'}}, '20261202')
        seen = {**states(), 'states_of': 'L-2'}
        self.answer(self.spec([page('P-1', 'design'), first, again, seen]), {'Q-2': {'v': 'yes'}}, '20261203')
        return first, again, seen

    def test_he_answers_other_and_approves_the_redraw(self):
        self.assertEqual(self.move_on(*self.other_then_redraw(replaces='Q-1')), [])

    def test_without_the_link_it_says_how(self):
        self.has(self.move_on(*self.other_then_redraw()), '"replaces": "Q-1"')

    def test_replaces_names_an_earlier_card(self):
        for other in ('Q-9', 'Q-1'):
            self.has(self.check(self.spec([page('P-1', 'design'), pick(replaces=other)]))[0], 'replaces names an earlier card')

    def test_he_comments_on_the_states_and_approves_their_replacement(self):
        self.answer(self.spec([page('P-1', 'design'), pick()]), {'Q-1': {'v': 'pick', 'pick': 'a'}})
        self.answer(self.spec([page('P-1', 'design'), pick(), states()]), {'Q-2': {'v': 'other', 'note': 'the empty one is dull'}}, '20261202')
        old, new = states(resolved='Redrawn.'), {**states(), 'id': 'L-2', 'headline': 'The list in every state, redrawn'}
        self.has(self.move_on(pick(), old), 'not approved yet')
        self.answer(self.spec([page('P-1', 'design'), pick(), old, new]), {'L-2': {'v': 'yes'}}, '20261203')
        self.assertEqual(self.move_on(pick(), old, new), [])
        # After the build only the settled states are compared, and the ones he sent back cannot stand in for them.
        def after(card):
            row = rows(approved=card, finished={'With chats': 'new.png', 'Loading': 'f-loading.png', 'Empty': 'f-empty.png', 'Something went wrong': 'f-error.png', 'On a phone': 'f-phone.png'})
            return self.check(self.spec([page('P-1', 'design'), pick(), old, new, page('P-2', 'after'), row, CHANGED], 'after'))[0]
        self.assertEqual(after('L-2'), [])
        self.has(after('Q-2'), 'not the design he settled on')

    def test_states_of_the_design_he_left_do_not_count(self):
        self.approved()
        self.code('')
        self.answer(self.spec([page('P-1', 'design'), pick(reopened='You asked for the other one.', in_app='removed'), states()]), {'Q-1': {'v': 'pick', 'pick': 'b'}}, '20261203')
        self.has(self.move_on(pick(), states()), 'not approved yet')


class OneVersionLeft(Case):
    def test_the_names_are_required_and_must_really_be_in_the_app(self):
        s = self.spec([page('P-1', 'design'), pick()])
        self.assertEqual(self.check(s)[0], [])
        s['steps'][1]['in_app'] = 'noSuchSwitch'
        self.has(self.check(s)[0], 'nowhere in the app')
        del s['steps'][1]['in_app']
        self.has(self.check(s)[0], 'in_app names')

    def test_a_word_the_app_already_had_is_refused(self):
        self.git('add', '.')
        self.git('commit', '-qm', 'x')
        self.git('update-ref', 'refs/remotes/origin/master', 'HEAD')
        self.has(self.check(self.spec([page('P-1', 'design'), pick()]))[0], 'already used before')

    def test_the_stage_cannot_move_on_while_one_is_left_even_if_the_deck_stops_naming_it(self):
        self.approved()
        moved = self.spec([page('P-1', 'design'), pick(), states(), page('P-2', 'before'), rows()], 'before')
        self.has(self.check(moved)[0], 'did not pick are still in the app')
        del moved['steps'][1]['in_app']
        self.has(self.check(moved)[0], 'did not pick are still in the app')
        self.code('')
        self.assertEqual(self.check(moved)[0], [])

    def test_a_piece_only_one_design_uses_may_stay_when_he_picks_it(self):
        q = pick()
        del q['in_app']
        q['variants'][0]['in_app'] = 'WideRows'
        self.code('WideRows TallRows')
        self.assertEqual(self.check(self.spec([page('P-1', 'design'), q]))[0], [])
        for chosen, left, gone in (('a', 'WideRows', True), ('b', 'WideRows', False)):
            self.answer(self.spec([page('P-1', 'design'), q]), {'Q-1': {'v': 'pick', 'pick': chosen}}, '2026120' + ('1' if chosen == 'a' else '2'))
            self.code(left)
            found = designs._leftover_problems(self.load(self.spec([page('P-1', 'design'), q])), designs.step_info(self.load(self.spec([page('P-1', 'design'), q]))), True)[0]
            self.assertEqual(found == [], gone, (chosen, found))
            os.remove(os.path.join(self.tmp, 'd.answers.2026120' + ('1' if chosen == 'a' else '2') + '.json'))
            self.code('WideRows TallRows')

    def test_reopening_after_the_others_were_removed(self):
        again = lambda **kw: self.spec([page('P-1', 'design'), pick(reopened='You asked to see them again.', **kw), states()])   # noqa: E731
        self.has(self.check(self.spec([page('P-1', 'design'), {**pick(), 'in_app': 'removed'}]))[0], 'a pick he saw before')
        self.approved()
        self.has(self.check(again(in_app='removed'))[0], 'says the designs were removed, but "chatListDesign" is in')
        self.code('')
        self.has(self.check(again())[0], '"in_app": "removed"')
        self.assertEqual(self.check(again(in_app='removed'))[0], [])

    def test_the_other_designs_stay_in_the_deck(self):
        self.approved()
        self.code('')
        s = self.spec([page('P-1', 'design'), {**states(), 'states_of': 'L-1'}, page('P-2', 'before'), rows()], 'before', retired={'Q-1': 'Settled.'})
        self.has(self.check(s)[0], 'ask for one of the other designs back')

    def test_an_app_that_cannot_be_searched_is_never_a_pass(self):
        self.approved()
        s = self.spec([page('P-1', 'design'), pick(), states(), page('P-2', 'before'), rows()], 'before', live={'worktree': 'no-such-tree'})
        self.has(self.check(s)[0], 'cannot be checked')
        os.rename(os.path.join(self.app, '.git'), os.path.join(self.app, 'gone'))
        self.has(self.check({**s, 'live': {'worktree': self.app}})[0], 'could not search')


class Compared(Case):
    def setUp(self):
        super().setUp()
        self.approved()
        self.code('')

    def pairs(self, spec):
        s = self.load(spec)
        return designs.compare(s, s['steps'][4]['calls'][0])

    def test_no_differences_only_when_it_ran_and_found_none(self):
        self.assertEqual(self.check(self.after())[0], [])
        self.assertEqual([p['boxes'] for p in self.pairs(self.after())], [[]] * 5)

    def test_a_difference_is_pointed_out_and_must_be_explained(self):
        self.shot('new', draw='rectangle 10,10 20,20')
        self.has(self.check(self.after())[0], '1 place differs')
        self.assertEqual(self.check(self.after(differs='A white square was added.'))[0], [])
        x, y, w, h = self.pairs(self.after())[0]['boxes'][0]
        self.assertTrue(x < 12.5 < 25 < x + w and y < 17 < 33 < y + h)

    def test_not_compared_is_refused_and_never_reads_as_no_differences(self):
        self.shot('new', size='90x60')
        self.has(self.check(self.after())[0], 'different widths')
        self.assertIsNone(self.pairs(self.after())[0]['boxes'])
        self.assertEqual(self.check(self.after(not_compared='This window cannot be made the same width.'))[0], [])
        self.has(self.check(self.after(finished={'With chats': 'a.png'}))[0], 'copy of the approved one')

    def test_the_approved_picture_is_the_one_he_saw(self):
        self.shot('a', draw='rectangle 10,10 20,20')
        self.shot('new', draw='rectangle 10,10 20,20')
        self.has(self.check(self.after())[0], 'changed after he answered')
        self.assertIsNone(self.pairs(self.after())[0]['boxes'])

    def test_a_copy_is_told_from_a_retake(self):
        shutil.copy(os.path.join(self.tmp, 'a.png'), os.path.join(self.tmp, 'new.png'))
        self.has(self.check(self.after())[0], 'copy of the approved one')
        with open(os.path.join(self.tmp, 'new.png'), 'ab') as f:
            f.write(b'touched')
        self.has(self.check(self.after())[0], 'copy of the approved one')
        self.shot('new')
        self.assertEqual(self.check(self.after())[0], [])

    def test_the_gate_reads_the_growing_deck_beside_a_separate_after_file(self):
        self.code('chatListDesign')
        self.load(self.spec([page('P-1', 'design'), pick(), states(), page('P-2', 'before'), rows()], 'before'))
        with open(os.path.join(self.tmp, 'd.after.json'), 'w') as f:
            json.dump({'title': 'After', 'steps': []}, f)
        self.has(check_gate(self.path, os.path.join(self.tmp, 'd.after.json'))[0], 'did not pick are still in the app')

    def test_an_after_build_deck_without_the_pair_is_refused(self):
        self.has(self.check(self.after(approved=None, finished=None))[0], 'show the finished screen beside the one he approved')

    def test_the_done_gate_fails_on_each_of_the_three(self):
        def gate(spec):
            self.load(spec)
            return check_gate(self.path)[0]
        self.assertFalse([p for p in gate(self.after()) if 'not finished: Q-' in p or 'not finished: L-1' in p])
        self.code('chatListDesign')
        self.has(gate(self.after()), 'did not pick are still in the app')
        self.code('')
        self.has(gate(self.after(approved=None, finished=None)), 'show the finished screen')
        s = self.after()
        s['steps'][2].pop('states_of')
        self.has(gate(s), 'not approved yet')


class Regions(Case):
    def px(self, a, b):
        return diff_regions(os.path.join(self.tmp, a + '.png'), os.path.join(self.tmp, b + '.png'))

    def test_each_place_on_its_own_and_a_longer_picture_counts(self):
        self.shot('two', draw='rectangle 2,2 8,8 rectangle 60,45 70,50')
        self.assertEqual(len(self.px('a', 'two')), 2)
        self.shot('faint', '#223349')
        self.assertEqual(len(self.px('a', 'faint')), 1)
        for colour in ('#000000', '#ffffff'):
            self.shot('short', colour)
            self.shot('long', colour, size='80x90')
            self.assertEqual((len(self.px('short', 'long')), len(self.px('long', 'short'))), (1, 1))


if __name__ == '__main__':
    unittest.main()
