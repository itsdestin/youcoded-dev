#!/usr/bin/env python3
"""Review deck v2 — the page Destin approves UI changes on, one point per step.

  python3 scripts/ui-review/review-cards.py build <spec.json> [--theme SLUG]     cut the crops, resolve every highlight box, write the HTML next to the spec
  python3 scripts/ui-review/review-cards.py serve <spec.json> [--no-build] [--port N] [--timeout MIN] [--theme SLUG]
        build it, serve it, print the address for the session to put in chat, save answers to <spec>.answers.json, exit when Destin submits
  python3 scripts/ui-review/review-cards.py preview <spec.json> [--sizes 1440x900,1024x768] [--themes midnight,light] [--out DIR] [--theme SLUG]
        build it, then look at it: one picture per page x window size x theme, plus contact.png laid out beside each other.
        READ THE CONTACT SHEET BEFORE `serve` — four sessions in one day handed Destin a deck whose header was
        visibly broken. The pictures land in <spec dir>/preview/<spec name>/ by default (emptied first), in every
        theme the deck carries; that folder is scratch and is not committed.
  python3 scripts/ui-review/review-cards.py selfie [--before origin/master] [--out DIR] [--dry-run]
        the DECK reviewed on a deck: renders a fixture carrying every kind of step with the deck code at
        <--before> and with this worktree's, then serves a review of the two, boxed by pixel difference.
        Run it for any change to page.css, page.js, the page template or the fixture. --dry-run lays the
        fixture out and writes the review spec without checking anything out, rendering or serving.
  python3 scripts/ui-review/review-cards.py wait  <spec.json> [--timeout MIN]
        block until the answers file says submitted (for a session that no longer holds the `serve` process)
  python3 scripts/ui-review/review-cards.py record <spec.json> ['<pasted summary>' | < file]
        the page's copy box, pasted back, becomes the submitted answers file — for a deck he answered as a
        plain file (no server to submit to); newlines optional, a chat paste flattens them
  python3 scripts/ui-review/review-cards.py decisions start|use|show|part|file|chat|rest <spec.json> ...
        the feature's page of what he decided, in his exact words (deck/decisions.py; AUTHORING.md "The decisions page"):
        a submitted deck copies his answers onto it, and the next build waits until each is filed and his chat messages are looked at
  python3 scripts/ui-review/review-cards.py contract-check <feature>.contract.json
        every row's source resolves to an answered step in a submitted deck and every mechanical guard exists on disk or on
        the contract's branch (exit 1 lists what doesn't); then reports, as ok:/todo: lines, whether the contract was signed
        (its own answers file) and whether the acceptance deck was submitted
  python3 scripts/ui-review/review-cards.py walkthrough-check <feature>.walkthrough.json [<feature>.walkthrough.after.json]   (or one hands-off deck: walkthrough-check <deck>.json)
        the done / not-done gate for the walkthrough flow: exit 1 listing what is unfinished (see deck/gate.py)
  python3 scripts/ui-review/review-cards.py acceptance <feature>.contract.json
        merge <feature>.contract.verdicts.json into <feature>.contract.acceptance.json — the contract graded, plus a yes/no per human row

Five step kinds, each named by its own fields: APPROVE (`changed`+`notice`, yes/no),
CHOICE (`variants` — a picture per option, pick one), DECIDE (`options` — one picture of
today plus written options, pick one), CLIP (`clip` — a RECORDING per run instead of a still,
for animations, hovers, transitions and bugs that only show in motion; files from
`scripts/ui-review/record-pair.sh`, Before | After play side by side with a shared replay),
and LIVE (`live` — panes of the RUNNING app he can hover, click and drag, one authored
candidate each out of youcoded's compare/registry.tsx; `variants` makes it a pick-one, their
absence a yes/no, and `serve` builds the worktree's practice app and serves it itself, at
`/app/`, so the panes survive a `serve` restart).

A step may instead be WORDS-ONLY ("words": true — no picture, no images folder needed): that
is the questions deck asked before anything is drawn. A QUESTION says what exists, what goes
wrong and what would change in three fields of its own (`today`, `problem`, `proposal`), and
offers 1–3 written options carrying their own `pros`/`cons` (one may be `"recommended": true`)
— or none, and is answered Yes / No / Don't know. Writing any of that as "Today: … Pro: …"
inside a summary is refused, by field name. A STATEMENT to approve (`changed` + `notice`,
`yes`/`no` relabels, no `today`) is the other words step, and is exempt from all of it.

The deck opens on whatever theme the app is on (read from ~/.claude/youcoded-appearance.json,
which the app rewrites on every theme change) — moved to the front of the spec's `themes`, or
added to it when the deck's pictures already exist in that theme. `--theme <slug>` overrides it;
`"theme": "fixed"` in the spec keeps the spec's own order, for a deck about one theme.

A CONTRACT step ("rows") is the definition of done signed off as one step; see
docs/archive/specs/2026-09-01-feature-flow-design.md.

Run `serve` in the background: its exit is the "review finished" signal and it prints the
feedback summary. There is deliberately no separate crop step — a stale intermediate file drew
wrong rings with no error in v1. Spec format + writing rules:
docs/archive/specs/2026-08-27-review-deck-v2-design.md (§4–5). History of the
three rejected formats before this one: docs/archive/handoffs/2026-08-27-review-deck-tooling-handoff.md."""
import argparse
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from deck.build import build_page, save_as_built                       # noqa: E402
from deck import decisions, designs, helpers, mistakes                              # noqa: E402
from deck.contract import AcceptanceError, acceptance_spec, acceptance_status, check_contract, contract_steps, signoff   # noqa: E402
from deck.gate import after_path, check_gate            # noqa: E402
from deck.crops import crop_images                      # noqa: E402
from deck.shotmark import crop_shot                     # noqa: E402
from deck.preview import can_render, preview as render_preview   # noqa: E402
from deck.selfie import selfie as run_selfie              # noqa: E402
from deck.serve import already_served, record, serve, wait_for_submit   # noqa: E402
from deck.spec import SpecError, apply_live_theme, load_spec, validate    # noqa: E402


def shared_key_specs(spec):
    """Other deck specs in this spec's folder that carry the same `key` (see main's WHY)."""
    twins = []
    try:
        for name in sorted(os.listdir(spec['_base'])):
            # WHY skip `<stem>.as-built.*.json` (2026-11-18): those are this deck's own kept copies of the version Destin saw, and they
            # carry its key on purpose; counting them warned on every build of every growing deck, so real twins were lost in the noise.
            if (not name.endswith('.json') or name == spec['_stem'] + '.json' or '.answers' in name
                    or name.startswith(spec['_stem'] + '.as-built.')):
                continue
            try:
                with open(os.path.join(spec['_base'], name)) as f:
                    other = json.load(f)
            except (OSError, ValueError):
                continue
            if isinstance(other, dict) and 'steps' in other and other.get('key') == spec.get('key'):
                twins.append(os.path.join(spec['_base'], name))
    except OSError:
        pass
    return twins


def answered(spec):
    """True when this deck's own answers file says Destin submitted it."""
    path = os.path.join(spec['_base'], spec['_stem'] + '.answers.json')
    try:
        with open(path) as f:
            return bool(json.load(f).get('submitted'))
    except (OSError, ValueError, AttributeError):
        return False


def build(spec):
    """Crop + resolve boxes + write the page. Returns 0, or 1 with the reasons on stderr and NO page written."""
    errors, warnings = (a + b for a, b in zip(validate(spec), decisions.check(spec)))
    if not errors:   # it reads his answers and compares pictures, so only on a deck that is otherwise sound
        errors, more = designs.check(spec)
        warnings += more
    if errors:
        print('\n'.join(errors), file=sys.stderr)
        return 1
    r = crop_images(spec, log=lambda m: print(m, file=sys.stderr))
    for w in warnings + r['warnings']:
        print('warning: ' + w, file=sys.stderr)
    # A live-only deck cuts nothing and names no images folder — spec['images'] would KeyError.
    if 'images' in spec:
        print(f'{r["count"]} crops → {os.path.join(spec["_base"], spec["images"])}')
    if r['missing']:
        return 1
    page, _ = build_page(spec, r['boxes'])
    out = os.path.join(spec['_base'], spec['out'])
    with open(out, 'w') as f:
        f.write(page)
    print('wrote', out)
    # WHY (code review F1): a spec not yet committed when he is shown it is kept beside the answers, so the done gate can read what he saw.
    kept = save_as_built(spec)
    if kept:
        print('kept the spec as he will see it:', kept)
    decisions.record_session(spec)
    return 0


def main(argv):
    # WHY: `serve` runs in the background with stdout redirected to a file; block-buffered, its
    # "[deck] http://…" line only appeared at exit — so the session quoted the bare port instead.
    if hasattr(sys.stdout, "reconfigure"):   # tests swap in a StringIO
        sys.stdout.reconfigure(line_buffering=True)
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    for c in ('build', 'preview', 'serve', 'wait', 'contract-check', 'acceptance', 'record'):
        sub.add_parser(c).add_argument('spec')
    # `record`: the copy box's text, pasted back, when the page had no server to submit to.
    # One argument or stdin; newlines optional (a chat paste flattens them — see parse_pasted).
    sub.choices['record'].add_argument('text', nargs='?', help='the pasted summary; omit to read stdin')
    for c in ('serve', 'wait'):
        # WHY 1440 (24 h), not 240: Destin opens review pages hours later; on 2026-10-15/16 three
        # served pages shut down unanswered and had to be relaunched by hand.
        sub.choices[c].add_argument('--timeout', type=float, default=1440, help='minutes to wait for a submit (exit 2 after)')
    sv = sub.choices['serve']
    sv.add_argument('--no-live', action='store_true',
                    help="don't build or serve /app/* for live panes — for a spec whose live.base "
                         "points at a server of its own (a test's stub), with nothing here to build")
    sv.add_argument('--no-build', action='store_true', help='serve the page as it is on disk')
    sv.add_argument('--port', type=int, default=0)
    for c in ('build', 'preview', 'serve'):
        sub.choices[c].add_argument('--theme', help="open the deck on this theme instead of the one the app is on")
        sub.choices[c].add_argument('--rebuild-answered', action='store_true',
                                    help='rebuild a deck whose answers file says submitted (rewrites its approved pictures)')
    # `walkthrough-check` takes the BEFORE-build walkthrough and optionally the after one (default:
    # `<stem>.after.json` beside it) — the done / not-done gate (deck/gate.py). Handled in main()
    # before a spec is loaded: it reads two raw specs and their answers, and needs no pictures.
    wc = sub.add_parser('walkthrough-check')
    wc.add_argument('spec', help='the before-build walkthrough, <feature>.walkthrough.json (or a hands-off deck: the one after-build deck)')
    wc.add_argument('after', nargs='?', help='the after-build walkthrough (default: <feature>.walkthrough.after.json)')
    # `selfie` is the one command with no spec of its own: it WRITES one.
    sf = sub.add_parser('selfie')
    sf.add_argument('--before', default='origin/master', help='the git ref to compare this worktree against')
    sf.add_argument('--out', help='where the fixture, the pictures and the review land (default: a fresh temp folder, printed)')
    sf.add_argument('--dry-run', action='store_true', help='lay the fixture out and write the review spec; check nothing out, render nothing, serve nothing')
    # `crop-shot` cuts part of a real screenshot and keeps its "real app" label (deck/shotmark.py says why).
    cs = sub.add_parser('crop-shot')
    cs.add_argument('src', help='a picture taken by shoot or explore')
    cs.add_argument('dst', help='where the cropped picture goes (usually the deck folder\'s pictures/)')
    cs.add_argument('box', nargs=4, type=int, metavar=('LEFT', 'TOP', 'WIDTH', 'HEIGHT'), help='the part to keep, in pixels')
    ab = sub.add_parser('app-before', help="photograph the app without this feature, to show which mistakes in the deck's pictures it already had")
    ab.add_argument('spec')
    # `import-earlier` (round 18): an older, separate deck's answers become answered topics of the feature's growing deck.
    ie = sub.add_parser('import-earlier')
    ie.add_argument('spec', help="the feature's growing deck (<feature>.json)")
    ie.add_argument('old', nargs='+', help='older separate deck specs of the same feature (their answers files sit beside them)')
    decisions.add_parser(sub)
    helpers.add_parsers(sub)
    pv = sub.choices['preview']
    pv.add_argument('--sizes', help='window sizes to shoot, comma separated (default 1440x900,1280x800,1024x768)')
    pv.add_argument('--themes', help="themes to shoot, comma separated (default: the deck's first two)")
    pv.add_argument('--out', help='where the pictures go (default <spec dir>/preview/<spec name>/)')
    a = ap.parse_args(argv)
    if a.cmd == 'decisions':
        return decisions.main(a)
    if a.cmd in helpers.BRIEFS:
        return helpers.main(a)
    if a.cmd == 'crop-shot':
        try:
            crop_shot(a.src, a.dst, a.box)
        except (ValueError, OSError) as e:
            print(str(e), file=sys.stderr)
            return 1
        print(f'wrote {a.dst} (still labelled as a real screenshot)')
        return 0
    if a.cmd == 'app-before':
        try:
            return mistakes.app_before(load_spec(a.spec))
        except (ValueError, OSError, SpecError) as e:
            print(str(e), file=sys.stderr)
            return 1
    if a.cmd == 'import-earlier':
        from deck.importer import import_earlier
        try:
            for line in import_earlier(a.spec, a.old):
                print(line)
        except (ValueError, OSError) as e:
            print(str(e), file=sys.stderr)
            return 1
        print('now build it: review-cards.py build ' + a.spec)
        return 0
    if a.cmd == 'walkthrough-check':
        # WHY exit 1 + `todo:` lines: close-out.sh relays them verbatim, the same shape contract-check
        # uses, so the script never reads an answers file itself.
        problems, notes = check_gate(a.spec, a.after)
        if problems:
            print('NOT FINISHED:\n' + '\n'.join('- ' + p for p in problems), file=sys.stderr)
            return 1
        print('ok: ' + notes[0])
        for n in notes[1:]:
            print('note: ' + n)
        return 0
    if a.cmd == 'selfie':
        # WHY before the try below: selfie has no `spec` argument to load — the review deck is
        # its OUTPUT. `finish` is main() again, so the deck it writes is built and served by
        # exactly the code path a session would type next, with no second copy of either.
        # WHY abspath (2026-09-25): selfie runs git and the builders from other folders, so a
        # relative --out was read against each of them — the paths doubled up, nothing built,
        # and the older copy's git worktree landed in the SHARED checkout instead of this one.
        out = os.path.abspath(a.out) if a.out else tempfile.mkdtemp(prefix='deck-selfie-')
        print('[selfie] working folder: ' + out)
        try:
            return run_selfie(a.before, out, log=lambda m: print('[selfie] ' + m),
                              dry_run=a.dry_run, finish=lambda p: main(['serve', p]))
        # Fix: a bad --before ref (typo, a branch not fetched here) used to end in a raw
        # RuntimeError traceback — `_add_worktree` raises it with git's own stderr already
        # in the message, so relay that as a plain refusal instead of a stack trace.
        except RuntimeError as e:
            print(str(e), file=sys.stderr)
            return 1
    try:
        spec = load_spec(a.spec)
        # WHY warn here (2026-09-16, dev-workspace.md): two specs in one feature folder with the
        # same `key` — rounds 2 and 3 of resume-filter-chips reused round 1's — only came to
        # light hours later, when the contract check refused the later rounds' sources. The
        # key names the answers file's `deck`, so a shared key means one round's answers can be
        # read as another's. A warning at build time is the moment it is cheap to fix.
        for twin in shared_key_specs(spec):
            print(f'[deck] WARNING: {os.path.basename(twin)} in the same folder also has key "{spec["key"]}" — '
                  'give each round its own key, or their answers will be read as each other\'s', file=sys.stderr)
        # WHY here and not in load_spec(): only the two commands that PAINT a page follow the
        # app's theme. contract-check and acceptance read the same spec and must see the order
        # its author wrote, or a row's meaning would depend on which theme Destin is using.
        # WHY refuse (2026-10-22, #183 wrap-up): a grader "re-checking" an approved step ran a
        # build on an ANSWERED round-2 deck and silently rewrote the 12 pictures Destin had
        # approved — the only record of what he said yes to. The rule already said "re-serve an
        # answered deck with --no-build"; this makes it execute instead of asking.
        rebuilds = a.cmd in ('build', 'preview') or (a.cmd == 'serve' and not a.no_build)
        # WHY a deck that grows is exempt (Destin, round 10): its routine IS to rebuild the same file each round
        # after he answers. It has no pictures to rewrite, and his submitted answers are kept as the earlier round.
        if rebuilds and not a.rebuild_answered and answered(spec) and spec.get('grows') is not True:
            print(f'[deck] {os.path.basename(a.spec)} is already answered — rebuilding would rewrite the pictures '
                  'Destin approved. Use `serve --no-build` to show it again, shoot new pictures into a run folder '
                  'to compare against it, or pass --rebuild-answered if a rebuild is truly intended.', file=sys.stderr)
            return 1
        # WHY: a new separate deck for a feature is refused (Destin, 2026-12-17; spec.separate_deck_problem).
        if rebuilds:
            from deck.spec import separate_deck_problem
            why = separate_deck_problem(spec)
            if why:
                print(f'[deck] {os.path.basename(a.spec)}: {why}', file=sys.stderr)
                return 1
        if a.cmd in ('build', 'preview', 'serve'):
            apply_live_theme(spec, a.theme, log=lambda m: print(m, file=sys.stderr))
        if a.cmd == 'build':
            return build(spec)
        if a.cmd == 'preview':
            # Asked before the build, so a machine with no browser is told immediately instead
            # of after minutes of cropping.
            if not can_render(lambda m: print(m, file=sys.stderr)):
                return 2
            # WHY build() here and not inside preview(): deck/preview.py importing this module
            # back would be a circular import. Pictures of a stale page are worse than none, so
            # a failed build stops the command.
            if build(spec) != 0:
                return 1
            return render_preview(spec,
                                  sizes=a.sizes.split(',') if a.sizes else None,
                                  themes=a.themes.split(',') if a.themes else None,
                                  out=a.out)
        if a.cmd == 'wait':
            return wait_for_submit(spec, timeout_min=a.timeout)
        if a.cmd == 'record':
            return record(spec, a.text if a.text is not None else sys.stdin.read())
        if a.cmd == 'contract-check':
            # Fix: check_contract() assumes a well-formed spec (a row with no `id` raised
            # KeyError, which close-out.sh then printed under "contract does not hold" — a
            # misleading error. Validate first, same as build(), so a malformed contract
            # gets the real writing-rules message instead of a traceback.
            errors, _ = validate(spec)
            if errors:
                print('\n'.join(errors), file=sys.stderr)
                return 1
            if not contract_steps(spec):
                print('no contract step in this spec (a step with "rows")', file=sys.stderr)
                return 1
            problems = check_contract(spec)
            if problems:
                print('\n'.join(problems), file=sys.stderr)
                return 1
            n = sum(len(st['rows']) for st in contract_steps(spec))
            # Three facts, three lines, `ok:`/`todo:` prefixed so close-out.sh can relay them
            # without parsing anything. Only the first is an exit code (see contract.py).
            print(f'ok: contract holds: {n} rows, every source answered and submitted, every guard found')
            for ok, line in (signoff(spec), acceptance_status(spec)):
                print(('ok: ' if ok else 'todo: ') + line)
            return 0
        if a.cmd == 'acceptance':
            # Fix: same as contract-check — a malformed contract must fail here with the
            # writing-rules message, not a KeyError from acceptance_spec() later.
            errors, _ = validate(spec)
            if errors:
                print('\n'.join(errors), file=sys.stderr)
                return 1
            vpath = os.path.join(spec['_base'], spec['_stem'] + '.verdicts.json')
            try:
                with open(vpath) as f:
                    verdicts = json.load(f)
            # Fix: OSError alone misses invalid JSON (a truncated/malformed verdicts file) —
            # catch both and show the real cause instead of the generic "no file" guess.
            except (OSError, ValueError) as e:
                print(f'cannot read verdicts file at {vpath}: {e} — the grader writes {{rowId: {{verdict, evidence}}}} there first', file=sys.stderr)
                return 1
            try:
                acc = acceptance_spec(spec, verdicts)
            except AcceptanceError as e:
                print(str(e), file=sys.stderr)
                return 1
            out = os.path.join(spec['_base'], spec['_stem'] + '.acceptance.json')
            with open(out, 'w') as f:
                json.dump(acc, f, indent=1)
            print('wrote', out, '— now: review-cards.py serve', out)
            return 0
        # WHY the lock is checked before build(): a second `serve` of the same spec used to
        # rebuild the page and re-cut the crops out from under the running server, THEN exit 3.
        other = already_served(spec)
        if other is not None:
            print(f'REFUSING: {spec["_stem"]} is already served by pid {other["pid"]} at {other["url"]}', file=sys.stderr)
            return 3
        if not a.no_build and build(spec) != 0:
            return 1
        return serve(spec, port=a.port, timeout_min=a.timeout, live=not a.no_live)
    except SpecError as e:
        print(str(e), file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
