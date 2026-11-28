"""Make it mine, 15 s feed cut, ROUND 12 (key "own15"): round 11's finished clip, with seconds 5-15
kept in the character of its first 5.

ROUND 12 (2026-11-28). He approved round 11 and said "the first 5 seconds of this are the most good
'base' sound i've heard yet. in sounds truly nice/hopeful and well composed." The post-mortem
(reference/README.md) found what the first 5 seconds do (one chord held nearly 4 s, the rocking
pattern unbroken, the pad still, the three-note tune once, cleanly) and what changes after them
(a new chord every bar, the pad moving 4 times, the tune climbing in new shapes and never coming
back, the music getting louder and the piano 15-20 % harder, a half-length bar just before the
name). This file is round 11's score (film_r11_own15.py: same tempo, picture, cut, first three
bars, ending and name) with ONLY those five things eased. Each change, and why:

 1. CHORDS: bars 3-4 are one chord, Cm11 Cm11 (round 11: Cm11 | Cm9). WHY: the base changes chord
    every two bars; Cm11 holds both of the tune's held notes there (F5 in bar 3, E-flat 5 in bar
    4), so nothing else had to move. Bar 5 keeps its own chord (B-flat 9 sus), the one cadence
    into the desert payoff (the base allows one a bar "at an ending or where the picture speeds
    up"). Changes after second 5: two (bar 5, bar 6), where there were three.
 2. THE PAD: holds F4 G4 B-flat 4 from the first beat to the end of bar 4, takes ONE voicing for
    bar 5 (E-flat 4 F4 B-flat 4, not round 11's split E-flat F B-flat -> E-flat F A-flat), then
    goes back to F4 G4 B-flat 4 for the desert and the name. WHY: "the pad not moving" was part of
    the first 5 seconds; round 11's pad moved 4 times after it, now twice.
 3. THE TUNE: bar 5 plays the brand cell again (B-flat 4 up to G5, F5 held) instead of a new
    climb (F5 G5 A-flat 5); the desert still lands on the top note B-flat 5. WHY: the tune "keeps
    climbing in new shapes and never comes back to the three notes"; now the cell comes back on
    "actually...", the desert is still the high point, and the name answers with the cell once
    more. The held F5 is the chord's fifth and is doubled by the pad's F4.
 4. THE LIFT: half as much. The level rise from the Tokyo cut is 0.75 dB (was 1.5) and the
    piano's touch rises at most 6 % (was 13 %). WHY: "it gets louder and the piano is played
    15-20 % harder"; the moments (Tokyo, the desert) still lift, gently.
 5. NO SHORT BAR BEFORE THE NAME: the 2-beat bar 7 and the ending's 2 pick-up beats now play as
    ONE ordinary 4-beat bar. The bass E-flat 2 struck at bar 7 is held through the pick-up (round
    11 struck a new B-flat 1 two beats in, as if a new bar began), and the pick-up's held chord is
    replaced by the rocking pattern carrying on (E-flat 4, B-flat 3, D4, B-flat 3, the same notes
    as the rest of the piece) under the name's B-flat 4 and G5. WHY: "a short half-length bar
    breaks the steady count just before the name". The picture and the name's moment (13.125 s)
    are unchanged; only what is played in that bar changed.

Not changed: tempo 128, the picture and its cut (film_r11_own15.CUT), LAG 0.12, bars 1-3 note for
note, the figure's touch, the name's notes, touches and landing chord, the loudness (-16 LUFS).
"""
import contextlib
import functools

import bed as BED
import blocks as B
import film_r11_own15 as R11
import recipes as R
from dsp import note
from films import Film
from motif import write

KEY = "own15"
LAG = R11.LAG
BPM, ODD, ODD_AT = R11.BPM, R11.ODD, R11.ODD_AT
BAR = R11.BAR
LAND = R11.LAND
BRIEF = R11.BRIEF

# CHANGE 3: bar 5 is the cell again (was "F5/1 G5/1 Ab5/2 | Bb5/3 G5/1")
TUNE = [(3, write("Bb4/1 G5/1 F5/2 | Eb5/1 D5/1 Eb5/2", label="tokyo")),
        (5, write("Bb4/1 G5/1 F5/2 | Bb5/3 G5/1", label="the cell again, then the top"))]
# CHANGE 1: bars 3-4 one chord (was "... Cm11 Cm9 ...")
CHORDS = "Ebmaj9 Ebmaj9 Cm11 Cm11 Bb9sus Ebmaj9"

# CHANGE 4: half the lift (round 11: SHAPE up to 1.13, SHAPE_ODD up to 1.07, LIFT (3, 1.5))
# WHY this low: the tune's own phrase shape (+-0.03 of touch, blocks.play_tune) already adds
# about 8 % between its first and second phrase; with a 1.06 peak the tune still rose 17 %
SHAPE = [(0.0, 1.02), (8.0, 1.025), (12.0, 1.04), (16.0, 1.035)]
SHAPE_ODD = [(0.0, 1.0), (1.0, 1.025), (2.0, 1.01)]
LIFT = (3, 0.75)

# CHANGE 2: the pad (beat of the span -> notes; None = to the end of the span). WHY a key for
# every span round 11 had: the bed may give bars 3-4 as one span (beat 8) or two (8, 12), and the
# ending as its own span; every one of them gets the same still voicing
_HOME = "F4 G4 Bb4"
PAD = {0: [(None, _HOME)], 8: [(None, _HOME)], 12: [(None, _HOME)],
       16: [(None, "Eb4 F4 Bb4")], 18: [(None, "Eb4 F4 Bb4")],
       20: [(None, _HOME)], 24: [(None, _HOME)], 26: [(None, _HOME)], 28: [(None, _HOME)]}

# CHANGE 5: the pick-up's two beats as the rocking pattern's second half (beat offset, note,
# touch). WHY these notes: bars 1-2's own pattern on beats 3, 3.5, 4, 4.5 is E-flat 4, B-flat 3,
# D4, B-flat 3; touches a little under bar 7's (0.28-0.29), settling into the name
PICKUP_FIG = [(0.0, "Eb4", 0.27), (0.5, "Bb3", 0.26), (1.0, "D4", 0.26), (1.5, "Bb3", 0.25)]


def _voice_by_hand(orig):
    def voice(self):
        out = orig(self)
        if not getattr(self.piece, "own15r12", False):
            return out
        res = []
        for beat, beats, chord, combo in out:
            k = int(round(beat))
            if k not in PAD:
                res.append((beat, beats, chord, combo))
                continue
            b = beat
            for n, names in PAD[k]:
                n = beats - (b - beat) if n is None else n
                res.append((b, n, chord, [note(x) for x in names.split()]))
                b += n
        return res
    return voice


def _render(orig):
    def render(band, plans, piece):
        if not getattr(piece, "own15r12", False):
            return orig(band, plans, piece)
        # WHY the same swap-and-restore as round 11 (only this piece changes; see its _render):
        # its own name (R11._play_name: the cell on the tune's piano, the landing chord)
        plans[-1].bars[0].chords = ["Ebmaj9"]
        old_voice, old_logo = BED.BedLine._voice, B.play_logo
        BED.BedLine._voice = _voice_by_hand(old_voice)
        B.play_logo = R11._play_name
        pad = band.pad

        def pad_shaped(beat, m, beats, vel, **kw):
            dyn = getattr(band, "dyn", None)
            return pad(beat, m, beats, vel * (dyn.lift(beat) if dyn is not None else 1.0), **kw)

        band.pad = pad_shaped
        piano = band.piano
        pick = plans[-1].beat0 + plans[-1].blen - 2.0
        odd0 = pick - ODD
        hand = float(getattr(piece, "touch", 1.0) or 1.0)
        state = {"fig": False}

        def piano_bar(bus, beat, m, beats, vel, *a, **kw):
            role = kw.get("role") or ""
            # CHANGE 5a: bar 7's bass held through the pick-up, so no new bar seems to start
            # (the figure strikes its bass with no role: told apart by being below C3)
            if bus == "piano" and not role and int(m) < note("C3") and abs(beat - odd0) < 1e-3 and beats < 4.0 - 1e-6:
                return piano(bus, beat, m, beats + 2.0, vel, *a, **kw)
            # CHANGE 5b: the ending's held chord (struck on the pick-up's first beat, no role) is
            # replaced, once, by the pattern's second half
            if bus == "piano" and not role and pick - 1e-6 <= beat < pick + 0.1:
                if not state["fig"]:
                    state["fig"] = True
                    tone = -0.25 + 0.2 * plans[-2].mood["tone"]     # WHY: acc_figure's own tone
                    for i, (off, nm, v) in enumerate(PICKUP_FIG):
                        piano("piano", pick + off, note(nm), 0.5, v / hand, tone=tone, pedal=False,
                              p=-0.1)    # WHY no role, pan -0.1: exactly as acc_figure strikes its notes
                return None
            return piano(bus, beat, m, beats, vel, *a, **kw)

        band.piano = piano_bar
        try:
            return orig(band, plans, piece)
        finally:
            BED.BedLine._voice, B.play_logo = old_voice, old_logo
            del band.pad, band.piano
    render.own15r12 = True
    return render


# WHY its own flag: every film_*.py is loaded together and each round's wrapper acts only on its
# own pieces (round 10: own15, round 11: own15r11, this: own15r12)
if not getattr(B.render, "own15r12", False):
    B.render = _render(B.render)


@contextlib.contextmanager
def _no_mutation():
    """WHY: tunebank.lay may change the last note of a phrase ending on a 4th bar at random. Round
    11's bar-4 E-flat 5 was left alone only because F (the mutation's step) was not in Cm9; over
    Cm11 it split into E-flat 5 + F5, a new tune shape, exactly what this round removes. Off for
    this build only (as film_r10_purple does)."""
    orig = R.TB.lay
    R.TB.lay = functools.partial(orig, mutate_rate=0.0)
    try:
        yield
    finally:
        R.TB.lay = orig


def piece(name):
    with _no_mutation():
        p = _build(name)
    return p


def _build(name):
    p = R.type_short(
        name, 15.0, land=LAND, bpm=BPM, odd=ODD, odd_at=ODD_AT, rit=1.0, seed=12, brief=BRIEF,
        chords=CHORDS, tune=TUNE, logo="piano", touch=R11.FIG_TOUCH, lift=LIFT, owner_over={"swing": "straight"},
        notes="own15 round 12 (Make it mine, 15 s feed cut): round 11 with seconds 5-15 kept like its first 5")
    p.own15r12 = True
    p.loudness = -16.0
    for s in p.sections:
        if getattr(s, "meter", 4) == ODD:
            s.shape = SHAPE_ODD
        elif "bars 3-6" in s.label:
            s.shape = SHAPE
    return p


FILMS = [Film("own15-r12", piece("own15-r12"), picture=BRIEF.picture, copy_to=None)]
